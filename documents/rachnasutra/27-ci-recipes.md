# CI recipes and report formats

For GitHub, GitLab, Azure Pipelines, Jenkins, Bitbucket, CircleCI and reviewdog. These formats need version 0.12.0 or newer.

## Which one do I use?

| Where you want to see findings | Format | Recipe |
|---|---|---|
| GitHub code scanning | `sarif` | [GitHub Actions](11-deployment-and-ci.md) |
| GitLab merge request widget | `gitlab` | [GitLab](#gitlab) |
| Azure DevOps test tab | `junit` | [Azure Pipelines](#azure-pipelines) |
| Jenkins test results | `junit` | [Jenkins](#jenkins) |
| Bitbucket Pipelines tests | `junit` | [Bitbucket](#bitbucket-pipelines) |
| CircleCI tests tab | `junit` | [CircleCI](#circleci) |
| Review comments on the changed lines | `rdjson` | [reviewdog](#reviewdog) |
| A tool that reads Checkstyle | `checkstyle` | `--format checkstyle` |
| A spreadsheet | `csv` | `--format csv` |
| A chat message or a ticket | `summary` | [Short text](#short-text-for-a-chat) |
| A pull request comment | `pr-comment` | [Shared workflow](11-deployment-and-ci.md) |

## Rules that hold for every format

- The gate is the same: `--fail-on` decides the exit code, whatever the format. A scan that stopped early, could not read a file or found nothing does not pass.
- `junit`, `gitlab`, `checkstyle`, `rdjson`, `csv`, `summary` and `pr-comment` hold no time stamp and no source code. The same code gives the same file. Checkstyle and rdjson include the 1-based column. rdjson `end.column` is exclusive, as SARIF defines it.
- Silenced findings are left out. With a baseline, `junit` marks accepted findings as skipped, `csv` has a `baseline` column and `summary` counts them apart. `gitlab`, `checkstyle` and `rdjson` list them, because those tools compare runs themselves.
- Only `junit` and `summary` can say in the file that a scan was partial. For the others, trust the exit code.
- The tool makes no network call. `npx` needs the network once to fetch the package.

The commands below are run by this project's tests (`test/formats.test.mjs`). That test is the stand-in for the host page. It checks GitLab code-quality JSON (description, check name, fingerprint, severity, path, line). It checks that Azure, Jenkins, Bitbucket and CircleCI would see a JUnit `<testsuites>` file with a `<failure>`. The test does not open those websites. Those accounts are not in this repository. An issue that only asks for a login to the real service, with no log that shows a command failed, is closed.

## GitLab

```yaml
ui-audit:
  image: node:22
  script:
    - npx --yes rachnasutra audit . --format gitlab --out reports --fail-on confirmed-critical
  artifacts:
    when: always
    reports:
      codequality: reports/latest.gitlab.json
```

## Azure Pipelines

```yaml
steps:
  - task: NodeTool@0
    inputs:
      versionSpec: '22.x'
  - script: npx --yes rachnasutra audit . --format junit --out reports --fail-on confirmed-critical
  - task: PublishTestResults@2
    condition: always()
    inputs:
      testResultsFormat: JUnit
      testResultsFiles: reports/latest.junit.xml
```

## Jenkins

```groovy
pipeline {
  agent { docker { image 'node:22' } }
  stages {
    stage('UI audit') {
      steps {
        sh 'npx --yes rachnasutra audit . --format junit --out reports --fail-on confirmed-critical'
      }
    }
  }
  post { always { junit 'reports/latest.junit.xml' } }
}
```

## Bitbucket Pipelines

Bitbucket picks up XML files in a folder named `test-reports` by itself.

```yaml
pipelines:
  default:
    - step:
        image: node:22
        script:
          - npx --yes rachnasutra audit . --format junit --out test-reports --fail-on confirmed-critical
```

## CircleCI

```yaml
version: 2.1
jobs:
  ui-audit:
    docker:
      - image: cimg/node:22.14
    steps:
      - checkout
      - run: npx --yes rachnasutra audit . --format junit --out test-results --fail-on confirmed-critical
      - store_test_results:
          path: test-results
workflows:
  audit:
    jobs:
      - ui-audit
```

## reviewdog

Install reviewdog first. Run the gate as its own step, because `export` does not fail on findings.

```bash
npx --yes rachnasutra export --format rdjson . | reviewdog -f=rdjson -reporter=local
npx --yes rachnasutra ci .
```

Use `-reporter=github-pr-review` or `-reporter=gitlab-mr-discussion` to post comments. Those need a token that your CI service provides.

## Short text for a chat

```bash
npx --yes rachnasutra export --format summary .
```

It shows the counts and the first five open findings. File names come from the repository, so read it before you paste it.

## pre-commit

Add the README recipe to `.pre-commit-config.yaml`. The hook id is `rachnasutra`. It runs on the same file types the CLI reads and passes those file names to `rachnasutra ci --fail-on high --allow-partial`. A high finding fails the commit. `npm run check:precommit` checks that the hook patterns equal the CLI extension list and runs `pre-commit try-repo` on a planted-bad file and a clean file.
