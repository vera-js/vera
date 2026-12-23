/**
 * **What leaves the editor and what comes in.** A copy, a cut and a drag give away the words with nothing of the page's own on them: not in the HTML another app
 * reads, and not in what the engine writes beside it for itself. What was taken is remembered as it was, so a paste of that very HTML, or a drop of that very drag,
 * puts back what the page had; an id that is still there is not doubled (`doubled.ts`). Anything else that comes in has every bag emptied.
 */
import type { Slice } from 'prosemirror-model';
import type { EditorProps, EditorView } from 'prosemirror-view';
import { bagless } from './bag.js';
import type { MarkupCheck } from './markup-check.js';

/** What a browser puts around the HTML it was given. */
const AROUND = /<!--[^]*?-->|<\/?(?:html|head|body|meta)\b[^>]*>|\s+/gi;

export const clipboard = ({ clean }: MarkupCheck): Pick<EditorProps, 'transformCopied' | 'transformPastedHTML' | 'transformPasted'> => {
  /** What was copied, cut or dragged last, and the same as it was given away. */
  let last: { slice: Slice; plain: Slice } | null = null;
  /** Between the two calls of one paste: what was taken, where its HTML is what comes in. */
  let ours: Slice | null = null;
  const isOurs = (html: string, { slice, plain }: { slice: Slice; plain: Slice }, view: EditorView): boolean => {
    if (slice === plain) return false;
    const given = view.serializeForClipboard(slice).dom.innerHTML;
    return html.includes(given) && html.replace(given, '').replace(AROUND, '') === '';
  };
  return {
    transformCopied: (slice) => {
      const plain = bagless(slice);
      last = { slice, plain };
      return plain;
    },
    /** The paste is read in a document that loads and runs nothing, with only what is allowed. */
    transformPastedHTML: (html, view) => {
      ours = last !== null && isOurs(html, last, view) ? last.slice : null;
      return clean(html, view.dom.ownerDocument).innerHTML;
    },
    transformPasted: (slice) => {
      const mine = ours ?? (slice === last?.plain ? last.slice : null);
      ours = null;
      return mine ?? bagless(slice);
    },
  };
};
