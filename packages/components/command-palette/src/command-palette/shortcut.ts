/**
 * **The `shortcut` attribute read** ("mod+k"): whether a key press is it. Pure.
 */
import { shortcutModifier, type ShortcutModifier } from '@verajs/components-utils';

export type Shortcut = (event: KeyboardEvent) => boolean;

/**
 * The text's shortcut, or null when it is none: an unknown modifier, or none but Shift, since a letter alone is typed into
 * fields and spoken by accident (WCAG 2.1.4). `mod` is Command on Apple systems and Control elsewhere.
 */
export const parseShortcut = (written: string, apple: boolean): Shortcut | null => {
  const parts = written.split('+');
  const last = (parts.pop() ?? '').trim().toLowerCase();
  const key = last === 'space' ? ' ' : last;
  /** The modifier words every component reads alike (components-utils), so "Win+K" here is kbd's and menu's too. */
  const held = new Set<ShortcutModifier>();
  for (const part of parts) {
    const modifier = shortcutModifier(part, apple);
    if (modifier === undefined) return null;
    held.add(modifier);
  }
  const [ctrl, meta, alt, shift] = [held.has('ctrl'), held.has('meta'), held.has('alt'), held.has('shift')];
  if (key === '' || !(ctrl || meta || alt)) return null;
  return (event) => {
    /** On a layout with other letters (or with Option, or a dead key) the key says nothing of the Latin one, and the place on the keyboard does. */
    const said = /^(?!Dead$)[ -~]+$/.test(event.key) ? event.key : event.code.replace(/^(?:Key|Digit)/, '');
    /** A sign may need Shift on this layout and not on the author's. */
    return said.toLowerCase() === key && event.ctrlKey === ctrl && event.metaKey === meta && event.altKey === alt && (event.shiftKey === shift || !/^[a-z0-9 ]/.test(key));
  };
};
