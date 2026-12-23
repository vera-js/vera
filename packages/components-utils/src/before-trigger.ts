/**
 * What a trigger (`@`, `/`) may stand after, beside the very start of the text: an opening bracket or quote, or a space. Not in `a@b.c`. For every
 * field that opens a list at the caret.
 */
export const BEFORE_TRIGGER = /[\s\p{Ps}\p{Pi}"'\u200B]/u;
