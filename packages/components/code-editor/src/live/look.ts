/**
 * **The code editor's look, on the shared tokens.** Each color of a word is 4.5:1 or more on SURFACE by the token's own reading, in light and in
 * dark. Forced colors replace them all, and the text stays.
 */
import { ACCENT, BORDER, BORDER_CONTROL, DANGER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SUCCESS, SURFACE, WARNING } from '@verajs/components-utils';

export const WORDS = { keyword: ACCENT, string: SUCCESS, value: WARNING, comment: FG_MUTED, invalid: DANGER };

/** The editor's own rules name light and dark, which a page's `color-scheme` does not tell it: each of them is written over here. */
export const LOOK = {
  '&': { color: FG, backgroundColor: SURFACE, border: `1px solid ${BORDER_CONTROL}`, borderRadius: RADIUS },
  '&.cm-focused': { outline: `2px solid ${FOCUS}`, outlineOffset: '2px' },
  '.cm-scroller': { borderRadius: 'inherit' },
  '.cm-gutters': { color: FG_MUTED, backgroundColor: SURFACE, borderColor: BORDER },
  '&.cm-focused .cm-matchingBracket': { backgroundColor: HOVER, outline: `1px solid ${BORDER_CONTROL}` },
  '&.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'transparent', outline: `1px solid ${DANGER}` },
  '.cm-foldPlaceholder': { color: FG, backgroundColor: HOVER, borderColor: BORDER_CONTROL },
  '.cm-tooltip, .cm-panels': { color: FG, backgroundColor: SURFACE, borderColor: BORDER },
};
