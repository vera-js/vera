/**
 * **<vera-button>'s decisions, as pure functions of what was read**, so each is a node row with no DOM: the values a
 * look attribute may take, and the accessible-name warnings a control calls for.
 */

/** The values each look attribute takes; anything else is no value (the base look), never a guess. */
export const VARIANTS = ['neutral', 'brand', 'danger'] as const;
export const APPEARANCES = ['filled', 'outlined', 'plain'] as const;
export const SCALES = ['sm', 'md', 'lg'] as const;
export const SHAPES = ['square', 'circle'] as const;

/** `value` when it is one of `allowed`, else null: an unknown word writes no mark, so no rule half-applies. */
export const pick = <T extends string>(allowed: readonly T[], value: string | null): T | null =>
  value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : null;

/** Whitespace collapsed and trimmed, as the accessible-name computation flattens text. */
export const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** What the name check read from one control. */
export type NameReading = {
  /** The computed accessible name, flattened. */
  name: string;
  /** The text a sighted user sees on the control, flattened. */
  visible: string;
  /** The name came from `aria-label` or `aria-labelledby` (written by the author), not from the content. */
  explicit: boolean;
};

export type NameWarning = 'button-no-name' | 'button-empty-name' | 'button-name-mismatch';

/**
 * **The accessible-name warnings for one control.**
 * - No name and nothing explicit: an icon-only control with no label (`button-no-name`).
 * - An explicit source that computes to nothing (`aria-label=""`, a labelledby pointing at empty or missing ids):
 *   the author meant to name it and the name is empty (`button-empty-name`).
 * - An explicit name that does not contain the visible text, compared case-insensitively: speech input says what it
 *   sees, and that word must reach the control (WCAG 2.5.3, `button-name-mismatch`).
 */
export const nameWarnings = ({ name, visible, explicit }: NameReading): NameWarning[] => {
  if (name === '') return [explicit ? 'button-empty-name' : 'button-no-name'];
  if (explicit && visible !== '' && !name.toLowerCase().includes(visible.toLowerCase())) return ['button-name-mismatch'];
  return [];
};
