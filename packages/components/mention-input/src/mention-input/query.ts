/** **What is being typed at the caret**: a trigger and the text after it, or nothing. No state and no DOM. */

export type Query = {
  trigger: string;
  /** The text between the trigger and the caret. */
  text: string;
  /** Where the trigger begins. */
  start: number;
  /** The caret. */
  end: number;
};

/** A trigger counts after one of these, or at the very start: an opening bracket or quote, or a space. Not in `a@b.c`. */
const BEFORE = /[\s\p{Ps}\p{Pi}"'\u200B]/u;

/** The query that ends at `caret`: from the last trigger in the word, with no space after it. Of two triggers at one place the longer. */
export const queryAt = (value: string, caret: number, triggers: readonly string[]): Query | null => {
  const word = value.slice(0, caret).search(/\S+$/);
  if (word < 0) return null;
  for (let start = caret - 1; start >= word; start--) {
    if (start > 0 && !BEFORE.test(value[start - 1])) continue;
    let found = '';
    for (const trigger of triggers) if (trigger.length > found.length && start + trigger.length <= caret && value.startsWith(trigger, start)) found = trigger;
    if (found !== '') return { trigger: found, text: value.slice(start + found.length, caret), start, end: caret };
  }
  return null;
};
