/** Plain-language help for every rule: who is hurt, how to check by hand, how long the fix takes. One source for `explain`, the SARIF help text and the HTML panel. */
export type FixEffort = 'minutes' | 'an hour' | 'a day or more';

export interface RuleHelp {
  affected: string[];
  test: string;
  effort: FixEffort;
}

const SR = 'Screen reader users';
const KB = 'Keyboard-only users';
const LV = 'People with low vision';
const MOB = 'Mobile users';

export const RULE_HELP: Record<string, RuleHelp> = {
  'RS-A11Y-001': { affected: [SR, 'People on slow connections'], test: 'Turn on a screen reader and move to the image. It should read useful text or skip a decorative image.', effort: 'minutes' },
  'RS-A11Y-002': { affected: [SR, 'People who translate pages'], test: 'Open the page source. The html element needs a lang value such as en.', effort: 'minutes' },
  'RS-A11Y-003': { affected: [LV, MOB], test: 'On a phone, pinch to zoom the page. It must zoom.', effort: 'minutes' },
  'RS-A11Y-004': { affected: [SR, 'Voice control users'], test: 'Tab to the control with a screen reader on. It must say what the control does, not just "button".', effort: 'minutes' },
  'RS-A11Y-005': { affected: [SR, 'Voice control users', 'People who click the label to focus a field'], test: 'Click the label text. The field must get focus. With a screen reader, the field name must be read.', effort: 'minutes' },
  'RS-A11Y-006': { affected: [KB, SR], test: 'Press Tab through the page. The focus must move in the order you read.', effort: 'minutes' },
  'RS-A11Y-007': { affected: [KB, SR, 'Switch device users'], test: 'Tab to the element and press Enter or Space. It must act, and a screen reader must call it a button or link.', effort: 'an hour' },
  'RS-A11Y-008': { affected: [SR, 'People with many tabs open'], test: 'Read the browser tab text. It must say what the page is.', effort: 'minutes' },
  'RS-A11Y-009': { affected: [SR], test: 'List the headings with a screen reader. Levels must not jump, for example h2 straight to h4.', effort: 'minutes' },
  'RS-A11Y-010': { affected: [KB, LV], test: 'Press Tab. You must always see where the focus is.', effort: 'an hour' },
  'RS-A11Y-011': { affected: [KB], test: 'Hover a control, then Tab to it. Both must show a clear change.', effort: 'minutes' },
  'RS-A11Y-012': { affected: ['People with attention or vestibular conditions', SR], test: 'Load the page with the sound on. Nothing may start by itself without a way to stop it.', effort: 'minutes' },
  'RS-A11Y-013': { affected: [LV, 'People in bright light', 'People with colour vision differences'], test: 'Check the text and background colours with a contrast checker. Ratio must be at least 4.5 to 1 (3 to 1 for large text).', effort: 'minutes' },
  'RS-A11Y-014': { affected: [MOB, 'People with tremor or limited dexterity'], test: 'Tap each small control with a thumb. It must be easy to hit without touching a neighbour.', effort: 'an hour' },
  'RS-A11Y-015': { affected: [SR, KB], test: 'With a screen reader, list the landmarks. A main region must exist.', effort: 'minutes' },
  'RS-A11Y-016': { affected: [SR, 'People who use label clicks'], test: 'Search the page source for the id. It must appear once.', effort: 'minutes' },
  'RS-A11Y-017': { affected: [SR], test: 'List the frames with a screen reader. Each must have a name.', effort: 'minutes' },
  'RS-A11Y-018': { affected: [KB, SR], test: 'Press Tab once on a fresh page. A "Skip to content" link should appear and work.', effort: 'minutes' },
  'RS-A11Y-019': { affected: ['People with memory or motor difficulties', MOB], test: 'Tap the field. The browser should offer to fill it in.', effort: 'minutes' },
  'RS-A11Y-020': { affected: [SR], test: 'List the headings with a screen reader. None may be empty.', effort: 'minutes' },
  'RS-A11Y-021': { affected: [LV, 'People with colour vision differences'], test: 'Look at the control edge on its background. It must be easy to see (3 to 1 or more).', effort: 'minutes' },
  'RS-A11Y-022': { affected: [SR], test: 'Check the lang attribute on the part. A foreign phrase needs its own language code.', effort: 'minutes' },
  'RS-RESP-001': { affected: [MOB, LV], test: 'Open the page on a phone. It must fit the screen without a desktop-sized layout.', effort: 'minutes' },
  'RS-RESP-002': { affected: [MOB, LV], test: 'Narrow the window to 320 pixels. Nothing may force sideways scrolling.', effort: 'an hour' },
  'RS-RESP-003': { affected: [MOB], test: 'Resize the window from wide to narrow. The layout must adapt.', effort: 'a day or more' },
  'RS-VIS-001': { affected: [LV, 'Older readers'], test: 'Read the text at normal distance on a phone. It must be comfortable.', effort: 'minutes' },
  'RS-PERF-001': { affected: ['Everyone on a slow connection', LV], test: 'Reload on a slow connection. The text must not jump when the image loads.', effort: 'minutes' },
  'RS-PERF-002': { affected: ['People on slow or metered connections'], test: 'Open the network tab and check the image size. It must not be far larger than it is shown.', effort: 'an hour' },
  'RS-A11Y-042': { affected: ['People with low vision', 'People who turn transparency off'], test: 'Turn on reduced transparency and read the text on the blurred surface.', effort: 'minutes' },
  'RS-A11Y-043': { affected: ['People who use contrast themes', 'Keyboard users'], test: 'Turn on a Windows contrast theme and tab through the page.', effort: 'minutes' },
  'RS-A11Y-044': { affected: ['Keyboard users'], test: 'Tab down a long page. The focused control must stay visible.', effort: 'minutes' },
  'RS-MOT-001': { affected: ['People with vestibular disorders', 'People who feel ill from motion'], test: 'Turn on "reduce motion" in your system settings and reload. Large movement must stop.', effort: 'an hour' },
  'RS-TOK-001': { affected: ['Design and engineering teams'], test: 'Search the styles for repeated colour values. Shared values should come from tokens.', effort: 'a day or more' },
  'RS-CONT-001': { affected: [SR, 'Voice control users', KB], test: 'List the links with a screen reader. Each must make sense out of context.', effort: 'minutes' },
  'RS-CONT-002': { affected: ['People with memory difficulties', SR], test: 'Type in the field. The hint must not be the only label, and it must not vanish and leave you lost.', effort: 'minutes' },
  'RS-TRUST-001': { affected: ['Anyone who may feel pressured', 'Customers (trust)'], test: 'Read the wording as a customer. A countdown or "only 2 left" claim must be true.', effort: 'minutes' },
  'RS-I18N-001': { affected: ['Screen reader users', 'People who translate pages'], test: 'Open the source. The html element needs a lang value.', effort: 'minutes' },
  'RS-I18N-002': { affected: ['People reading a right-to-left page'], test: 'Set dir=rtl and check that spacing follows the new direction.', effort: 'an hour' },
  'RS-I18N-003': { affected: ['People reading a longer translation', 'Mobile users'], test: 'Make the text about 30 percent longer. It must still fit.', effort: 'an hour' },
  'RS-I18N-004': { affected: ['Screen reader users', 'People who translate pages'], test: 'Read the alt. A full sentence should be HTML text, not only an image.', effort: 'minutes' },
  'RS-A11Y-023': { affected: [SR, 'People who need a steady page'], test: 'Reload. The text must not scroll by itself.', effort: 'minutes' },
  'RS-A11Y-024': { affected: [LV, 'People who are distracted by flashing'], test: 'Look at the text. It must not blink.', effort: 'minutes' },
  'RS-A11Y-025': { affected: [SR, KB], test: 'Load the page. Focus must not jump to a field before you have seen the top.', effort: 'minutes' },
  'RS-A11Y-026': { affected: [SR, KB], test: 'Activate the link. You must be told it opens a new window.', effort: 'minutes' },
  'RS-A11Y-027': { affected: [SR], test: 'Move through the table. Each cell must have a header.', effort: 'an hour' },
  'RS-A11Y-028': { affected: [KB, SR], test: 'Tab through the control. There must be one stop and one name.', effort: 'minutes' },
  'RS-A11Y-029': { affected: [SR], test: 'Tab to the image button. It must say what it does.', effort: 'minutes' },
  'RS-A11Y-030': { affected: [SR], test: 'Read the page. Main text must not be hidden from the screen reader.', effort: 'minutes' },
  'RS-A11Y-031': { affected: [KB, SR], test: 'Activate the link. It must go somewhere, or be a button.', effort: 'minutes' },
  'RS-A11Y-032': { affected: [SR, 'Voice control users'], test: 'Focus the select. It must say what the choice is for.', effort: 'minutes' },
  'RS-A11Y-033': { affected: [SR], test: 'Enter the group. The legend must be announced.', effort: 'minutes' },
  'RS-A11Y-034': { affected: [SR, KB], test: 'Press the accesskey letter with a screen reader on. The reader shortcut must still work.', effort: 'minutes' },
  'RS-A11Y-035': { affected: [SR], test: 'Read the element with a screen reader. It must announce a real role such as button or link.', effort: 'minutes' },
  'RS-A11Y-036': { affected: [SR], test: 'Inspect the aria attribute. The name and value must match WAI-ARIA.', effort: 'minutes' },
  'RS-A11Y-037': { affected: [KB, SR], test: 'Tab through the page. Focus must not land inside content marked aria-hidden.', effort: 'minutes' },
  'RS-A11Y-038': { affected: [SR], test: 'Click the label. Focus must move to the matching control.', effort: 'minutes' },
  'RS-A11Y-039': { affected: ['People who are deaf or hard of hearing'], test: 'Play the video with the sound off. Captions must show the speech.', effort: 'an hour' },
  'RS-A11Y-040': { affected: [SR, 'People who read slowly'], test: 'Leave the page open. It must not reload or redirect on its own.', effort: 'minutes' },
  'RS-A11Y-041': { affected: [SR], test: 'Read the list with a screen reader. It must announce a list and each item.', effort: 'minutes' },
  'RS-DQ-001': { affected: [SR], test: 'List the headings. There should be one h1.', effort: 'minutes' },
  'RS-DQ-002': { affected: ['People with dyslexia', LV], test: 'Read a justified paragraph. Gaps between words should be even. Prefer left alignment.', effort: 'minutes' },
  'RS-DQ-003': { affected: [LV], test: 'Increase the browser text size. Text set in points may not grow.', effort: 'minutes' },
  'RS-DQ-004': { affected: ['People who find motion distracting'], test: 'Change the control state. Only the intended properties should animate.', effort: 'minutes' },
  'RS-DQ-005': { affected: ['People who feel ill from motion'], test: 'Play the motion. It should settle without bouncing past the end.', effort: 'minutes' },
  'RS-DQ-006': { affected: [LV], test: 'Read the gradient text. Every letter must stay readable.', effort: 'minutes' },
  'RS-DQ-007': { affected: ['People scanning a busy page'], test: 'Look at the page. One card should not contain another card.', effort: 'minutes' },
  'RS-DQ-008': { affected: ['People with dyslexia', LV], test: 'Read a sentence. Letters should not look stretched apart.', effort: 'minutes' },
  'RS-DQ-009': { affected: ['People scanning a busy page'], test: 'List the named font families. Three or fewer is enough.', effort: 'minutes' },
  'RS-DQ-010': { affected: ['People who switch theme'], test: 'Change the token. Nearby colours should follow it.', effort: 'an hour' },
  'RS-PERF-003': { affected: ['Everyone on a slow connection'], test: 'Reload on a slow network. Text should appear before the head script finishes.', effort: 'minutes' },
  'RS-PERF-004': { affected: ['People on slow or metered connections'], test: 'Check the HTML size. A large picture should be its own file.', effort: 'an hour' },
  'RS-RESP-004': { affected: [MOB, LV], test: 'Open the page at 390 pixels wide. It must fit the screen.', effort: 'minutes' },
  'RS-MOT-002': { affected: ['People who feel ill from motion'], test: 'Turn on reduced motion and reload. The looping animation must stop.', effort: 'an hour' },
  'RS-CONT-003': { affected: [SR], test: 'Listen to the image. The alt must describe it, not name the file.', effort: 'minutes' },
};

/** Short Markdown for SARIF `help` and the HTML panel. */
export function helpMarkdown(id: string): string {
  const h = RULE_HELP[id];
  return h ? [`**Who is affected:** ${h.affected.join('; ')}`, `**Test by hand:** ${h.test}`, `**Typical fix time:** ${h.effort}`].join('\n\n') : '';
}
