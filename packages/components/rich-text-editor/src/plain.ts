/**
 * **The `./plain` entry: your own `<div data-vera-rich-text-editor>` around a `<textarea>` of HTML as a rich text editor, with your own `<button data-vera-command="bold">`s in it, no element
 * of ours and no core.** Importing this serves the document (its one side effect); `adopt(root)` a shadow root. The tag's methods are functions here, with the box first.
 */
import { adoptMarked, afterPaint, type Marked, serveMarked } from '@verajs/components-utils';
import * as calls from './rich-text-editor/serve.js';

export { setPlugins, setUpload } from './rich-text-editor/serve.js';

const EDITOR: Marked = {
  key: '_$veraRichTextEditorPlain$',
  heard: 'vera-rich-text-editor-heard',
  mark: 'data-vera-rich-text-editor',
  serve: (element, gone) => {
    const host = element as calls.RichTextHost;
    /** Until it loads it is the page's textarea, so the wiring waits for the first paint to pass; a call wires it sooner. */
    const later = /*@__NOINLINE__*/ afterPaint(host, host.getAttribute('data-vera-load') === 'eager', () => calls.wire(host, calls.plainWay(host, gone)));
    host[calls.WAKE] = later.wake;
    return () => {
      host[calls.WAKE] = undefined;
      later.release();
    };
  },
};
/** Served at once, where a call comes before the frame that would. */
const served = (box: HTMLElement): HTMLElement => {
  serveMarked(box, EDITOR);
  return box;
};

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, EDITOR);

/** Loads the live editor. True once it is in the textarea's place, false where the textarea stays. */
export const ready = (box: HTMLElement): Promise<boolean> => calls.ready(served(box));
/** Runs a command as a press on its button does. False where it has nothing to do, the page refused it, or the live editor is not there yet, which it then loads. */
export const format = (box: HTMLElement, name: string, value?: string): boolean => calls.format(served(box), name, value);

if (typeof document !== 'undefined') adopt(document);

export type { RichTextEditor, RichTextFormatDetail, RichTextInsert, RichTextMethods, RichTextPlugin } from './types.js';
