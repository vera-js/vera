/** **A text from outside for a component over a textarea**: what it says of it, and what is done where no live editor is there to put two texts together. */
import { writeField } from './field-value.js';

/** Where the person changed the same lines meanwhile, `clashes` are those in `now`, the text as it is, and nothing is written. */
export type Received = { taken: true } | { taken: false; now: string; clashes: readonly { from: number; to: number }[] };
/** How a text from outside is put in the field. */
export type ReceiveOptions = {
  /** The text it was made from. Left out, the text as it is now. */
  from?: string | undefined;
  /** False: the person's undo does not take it back, as with another writer's words. */
  undo?: boolean | undefined;
};

/** As a textarea holds it: a line break is one character. */
export const asHeld = (text: string): string => text.replace(/\r\n?/g, '\n');

/** Nothing here puts two texts together: one that was made from another text than the textarea's is not taken. */
export const receiveInField = (field: HTMLTextAreaElement, given: string, { from }: ReceiveOptions = {}): Received => {
  const now = field.value;
  const text = asHeld(given);
  if (from !== undefined && asHeld(from) !== now && text !== now) return { taken: false, now, clashes: [{ from: 0, to: now.length }] };
  if (text !== now) writeField(field, text);
  return { taken: true };
};
