/** What the events say. */
export type MentionQueryDetail = { trigger: string; query: string };
/** `option` is the author's own. A listener of `beforementionselect` may put another `value` in. */
export type MentionSelectDetail = { trigger: string; value: string; label: string; option: HTMLOptionElement };
