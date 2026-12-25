/**
 * **The `./plain` entry: your own `<div data-vera-markdown-editor>` around a `<textarea>` as a Markdown editor, with your own `<button data-vera-command="bold">`s in it, no element of ours
 * and no core.** Importing this serves the document (its one side effect); `adopt(root)` a shadow root. The tag's methods are functions here, with the box first.
 */
import { adoptMarked, type Marked, type Received, type ReceiveOptions, serveMarked } from '@verajs/components-utils';
import * as calls from './markdown-editor/serve.js';

export { commands, format, insert, reveal, select, selectionOf, setPlugins } from './markdown-editor/serve.js';

const EDITOR: Marked = { key: '_$veraMarkdownEditorPlain$', heard: 'vera-markdown-editor-heard', mark: 'data-vera-markdown-editor', serve: (host, gone) => calls.serve(host, '[data-vera-markdown-editor]', 'data-vera-', gone) };
/** Served at once, where a call comes before the frame that would. */
const served = (box: HTMLElement): HTMLElement => {
  serveMarked(box, EDITOR);
  return box;
};

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, EDITOR);

/** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
export const ready = (box: HTMLElement): Promise<boolean> => calls.ready(served(box));
/** Puts in a whole text from outside, beside what was typed since the one it was made from. Where both changed one line it writes nothing, and says where. */
export const receive = (box: HTMLElement, text: string, options?: ReceiveOptions): Promise<Received> => calls.receive(served(box), text, options);

if (typeof document !== 'undefined') adopt(document);

export type { MarkdownCommand } from './markdown-editor/commands.js';
export type { MarkdownChange, MarkdownCommandState, MarkdownEditor, MarkdownFilesDetail, MarkdownFormatDetail, MarkdownMethods, MarkdownPlugin, MarkdownState } from './types.js';
