/**
 * **The words a shortcut's modifiers are written in, read one way by every component**: kbd spells them, menu writes
 * them to `aria-keyshortcuts`, command-palette matches a key press by them. Each had its own table and they had drifted
 * ("Win+K" named a menu shortcut that a palette's grammar refused and kbd showed as a plain key).
 */

/** A modifier key, by its role. */
export type ShortcutModifier = 'ctrl' | 'alt' | 'shift' | 'meta';

/** Every word an author may write for a modifier, lower-cased. `mod` is not here: it depends on the platform. */
const WORDS: Readonly<Record<string, ShortcutModifier>> = {
  ctrl: 'ctrl',
  control: 'ctrl',
  alt: 'alt',
  option: 'alt',
  shift: 'shift',
  meta: 'meta',
  cmd: 'meta',
  command: 'meta',
  win: 'meta',
};

/**
 * The modifier `word` names, in any case and with spaces around it trimmed, or undefined when it names none. `mod` is
 * Command on Apple systems and Control elsewhere.
 *
 * @param word One `+`-separated part of a written shortcut
 * @param apple Whether the reader is on an Apple system
 */
export const shortcutModifier = (word: string, apple: boolean): ShortcutModifier | undefined => {
  const lower = word.trim().toLowerCase();
  if (lower === 'mod') return apple ? 'meta' : 'ctrl';
  /** Own keys only: "constructor" or "toString" is a key name, not a modifier. */
  return Object.hasOwn(WORDS, lower) ? WORDS[lower] : undefined;
};
