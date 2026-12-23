/**
 * **A shortcut as an author writes it ("Mod+K", "/"), read two ways**: what assistive technology is told, and whether a key
 * press is it. Pure. The modifiers' words are `shortcut-words.ts`', so every component takes the same ones.
 */
import { shortcutModifier, type ShortcutModifier } from './shortcut-words.js';

/** Whether a key press is the shortcut. */
export type Shortcut = (event: KeyboardEvent) => boolean;

/** Each modifier by ARIA's name. */
const ARIA_MODIFIER: Readonly<Record<ShortcutModifier, string>> = { ctrl: 'Control', alt: 'Alt', shift: 'Shift', meta: 'Meta' };

/**
 * A written shortcut in `aria-keyshortcuts`' form ("Control+Shift+K"), or null when it does not parse as words: glyphs
 * such as ⌘ are not guessed. The last part is one character (upper-cased), a function key, or a key name of one word.
 */
export const ariaShortcut = (text: string, apple: boolean): string | null => {
  const parts = text.trim().split(/\s*\+\s*/);
  const key = parts.pop() ?? '';
  const said: string[] = [];
  for (const part of parts) {
    const modifier = shortcutModifier(part, apple);
    if (modifier === undefined) return null;
    said.push(ARIA_MODIFIER[modifier]);
  }
  if (/^[!-~]$/.test(key)) said.push(key.toUpperCase());
  else if (/^(F([1-9]|1\d|2[0-4])|[A-Z][a-z]+([A-Z][a-z]+)*)$/.test(key)) said.push(key);
  else return null;
  return said.join('+');
};

/**
 * The text's shortcut, or null when it is none: an unknown modifier, or none but Shift where `alone` does not allow it, since a
 * letter alone is typed into fields and spoken by accident (WCAG 2.1.4). `mod` is Command on Apple systems and Control elsewhere.
 *
 * @param written "mod+k", in any case
 * @param apple Whether the reader is on an Apple system
 * @param alone Whether a key with no Ctrl, Alt or Meta is one too: only for a caller that asks first whether somebody is typing
 */
export const shortcutPress = (written: string, apple: boolean, alone?: boolean): Shortcut | null => {
  const parts = written.split('+');
  const last = (parts.pop() ?? '').trim().toLowerCase();
  const key = last === 'space' ? ' ' : last;
  const held = new Set<ShortcutModifier>();
  for (const part of parts) {
    const modifier = shortcutModifier(part, apple);
    if (modifier === undefined) return null;
    held.add(modifier);
  }
  const [ctrl, meta, alt, shift] = [held.has('ctrl'), held.has('meta'), held.has('alt'), held.has('shift')];
  if (key === '' || !(ctrl || meta || alt || alone)) return null;
  return (event) => {
    /** On a layout with other letters (or with Option, or a dead key) the key says nothing of the Latin one, and the place on the keyboard does. */
    const said = /^(?!Dead$)[ -~]+$/.test(event.key) ? event.key : event.code.replace(/^(?:Key|Digit)/, '');
    /** A sign may need Shift on this layout and not on the author's. */
    return said.toLowerCase() === key && event.ctrlKey === ctrl && event.metaKey === meta && event.altKey === alt && (event.shiftKey === shift || !/^[a-z0-9 ]/.test(key));
  };
};
