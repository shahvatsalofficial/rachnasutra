import { commandFlags } from './help.js';

export const SHELLS = ['bash', 'zsh', 'fish', 'powershell'] as const;

/** Tab-completion script for a shell. Words come from the command table, so help and completion cannot drift. */
export function completionScript(shell: string): string | undefined {
  const table = commandFlags();
  const commands = Object.keys(table);
  const words = (list: string[]): string => list.join(' ');
  const flagsOf = (c: string): string[] => [...table[c].map((f) => `--${f}`), '--help'];
  if (shell === 'bash' || shell === 'zsh') {
    const cases = commands.map((c) => `    ${c}) COMPREPLY=($(compgen -W "${words(flagsOf(c))}" -- "$cur")) ;;`).join('\n');
    return [
      ...(shell === 'zsh' ? ['autoload -U +X bashcompinit && bashcompinit'] : []),
      '_rachnasutra() {',
      '  local cur="${COMP_WORDS[COMP_CWORD]}" cmd="${COMP_WORDS[1]}"',
      `  if [ "$COMP_CWORD" -eq 1 ]; then COMPREPLY=($(compgen -W "${words(commands)}" -- "$cur")); return; fi`,
      '  case "$cmd" in',
      cases,
      '  esac',
      '}',
      'complete -F _rachnasutra rachnasutra',
      '',
    ].join('\n');
  }
  if (shell === 'fish') {
    return [
      `complete -c rachnasutra -f -n '__fish_use_subcommand' -a '${words(commands)}'`,
      ...commands.flatMap((c) => flagsOf(c).map((f) => `complete -c rachnasutra -n '__fish_seen_subcommand_from ${c}' -l ${f.slice(2)}`)),
      '',
    ].join('\n');
  }
  if (shell === 'powershell') {
    const entries = commands.map((c) => `    '${c}' = @(${flagsOf(c).map((f) => `'${f}'`).join(', ')})`).join('\n');
    return [
      'Register-ArgumentCompleter -Native -CommandName rachnasutra -ScriptBlock {',
      '  param($wordToComplete, $commandAst)',
      '  $table = @{',
      entries,
      '  }',
      '  $words = @($commandAst.CommandElements | ForEach-Object { $_.ToString() })',
      '  $options = if ($words.Count -le 1 -or ($words.Count -eq 2 -and $wordToComplete)) { $table.Keys | Sort-Object } else { $table[$words[1]] }',
      '  $options | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object { [System.Management.Automation.CompletionResult]::new($_, $_, "ParameterValue", $_) }',
      '}',
      '',
    ].join('\n');
  }
  return undefined;
}
