/**
 * **The `shortcut` attribute read** ("mod+k"): whether a key press is it. Pure.
 */
export type Shortcut = (event: KeyboardEvent) => boolean;

/**
 * The text's shortcut, or null when it is none: an unknown modifier, or none but Shift, since a letter alone is typed into
 * fields and spoken by accident (WCAG 2.1.4). `mod` is Command on Apple systems and Control elsewhere.
 */
export const parseShortcut = (written: string, apple: boolean): Shortcut | null => {
  const parts = written
    .toLowerCase()
    .split('+')
    .map((part) => part.trim().replace(/^mod$/, apple ? 'meta' : 'ctrl'));
  const last = parts.pop() ?? '';
  const key = last === 'space' ? ' ' : last;
  const held = (names: RegExp): boolean => parts.some((part) => names.test(part));
  const [ctrl, meta, alt, shift] = [held(/^(?:ctrl|control)$/), held(/^(?:meta|cmd|command)$/), held(/^(?:alt|option)$/), held(/^shift$/)];
  if (key === '' || !(ctrl || meta || alt) || !parts.every((part) => /^(?:ctrl|control|meta|cmd|command|alt|option|shift)$/.test(part))) return null;
  return (event) => {
    /** On a layout with other letters (or with Option, or a dead key) the key says nothing of the Latin one, and the place on the keyboard does. */
    const said = /^(?!Dead$)[ -~]+$/.test(event.key) ? event.key : event.code.replace(/^(?:Key|Digit)/, '');
    /** A sign may need Shift on this layout and not on the author's. */
    return said.toLowerCase() === key && event.ctrlKey === ctrl && event.metaKey === meta && event.altKey === alt && (event.shiftKey === shift || !/^[a-z0-9 ]/.test(key));
  };
};
