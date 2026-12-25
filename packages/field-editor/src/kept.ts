import type { EditorSelection } from '@codemirror/state';

/**
 * On a textarea whose editor was released, or whose place was restored: what undo knows, for the next one over the same text. An element that moves to another
 * window, or is taken out and put back, is wired anew. Not over an empty text: a page that clears one textarea for its next entry would have the last one's words
 * brought back. So a text its writer emptied is not brought back after a move. The minifier leaves the name alone, and `./place` is a bundle of its own.
 */
export const KEPT = '_$veraFieldKept$';
type Kept = { text: string; undone: unknown; selection?: EditorSelection };
/** A textarea that remembers what its editor was, from one time on the page to the next. */
export interface KeptField extends HTMLTextAreaElement { [KEPT]?: Kept | undefined }
