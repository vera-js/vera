/** What the events say. */
export type MentionQueryDetail = { trigger: string; query: string };
/** `option` is the author's own. A listener of `beforementionselect` may put another `value` in. */
export type MentionSelectDetail = { trigger: string; value: string; label: string; option: HTMLOptionElement };

/** From the field's border box, in its own unscaled pixels, as if the field were not scrolled. */
export type Spot = { x: number; y: number; width: number; height: number };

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
