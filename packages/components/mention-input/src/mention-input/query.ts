/** **What is being typed at the caret**: a trigger and the text after it, or nothing. No state and no DOM. */
import { BEFORE_TRIGGER } from '@verajs/components-utils';

/** A mention being typed: its trigger, and the text after it. */
export type Query = {
  trigger: string;
  /** The text between the trigger and the caret. */
  text: string;
  /** Where the trigger begins. */
  start: number;
  /** The caret. */
  end: number;
};

const SPACE = /\s/;

/** The query that ends at `caret`: from the last trigger in the word, with no space after it. Of two triggers at one place the longer. */
export const queryAt = (value: string, caret: number, triggers: readonly string[]): Query | null => {
  /** Back from the caret to the first space. A pattern for the word (`/\S+$/`) starts again at each letter of every word before it: after a pasted address of 10,000 it took 50 to 170 ms at each key (Node). */
  for (let start = caret - 1; start >= 0 && !SPACE.test(value[start]); start--) {
    if (start > 0 && !BEFORE_TRIGGER.test(value[start - 1])) continue;
    let found = '';
    for (const trigger of triggers) if (trigger.length > found.length && start + trigger.length <= caret && value.startsWith(trigger, start)) found = trigger;
    if (found !== '') return { trigger: found, text: value.slice(start + found.length, caret), start, end: caret };
  }
  return null;
};

/**
 * Every mention in the text: a trigger where one may begin, and the word after it, where `known` says it is a name. Marks of
 * punctuation that end the word are left off one by one until it is one: "@ann," and "(@ann)" mark "@ann".
 */
export const mentionsIn = (value: string, triggers: readonly string[], known: (trigger: string, name: string) => boolean): { start: number; end: number }[] => {
  const spans: { start: number; end: number }[] = [];
  const longest = [...triggers].sort((a, b) => b.length - a.length);
  const word = /\S*/y;
  for (let at = 0; at < value.length; at++) {
    if (at > 0 && !BEFORE_TRIGGER.test(value[at - 1] as string)) continue;
    const trigger = longest.find((each) => value.startsWith(each, at));
    if (trigger === undefined) continue;
    word.lastIndex = at + trigger.length;
    let name = word.exec(value)?.[0] ?? '';
    while (name !== '' && !known(trigger, name) && /\p{P}$/u.test(name)) name = name.slice(0, -1);
    if (name === '' || !known(trigger, name)) continue;
    spans.push({ start: at, end: at + trigger.length + name.length });
    at += trigger.length + name.length - 1;
  }
  return spans;
};
