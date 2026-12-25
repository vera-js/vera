/** **The element around a live editor, and back**, for an entry of this package that must not bring the element with it. */
import type { EditorView } from '@codemirror/view';
import type { ControlsKey, MarkdownHost } from './serve.js';
import type { Live } from '../live/live.js';

/** The element's own name for what it hands the parts of this package, held to it by its type. */
const CONTROLS: ControlsKey = '_$veraMarkdown$';

export const hostOf = (view: EditorView): MarkdownHost | null => {
  let node = view.dom.parentElement;
  while (node !== null && !(CONTROLS in node)) node = node.parentElement;
  return node as MarkdownHost | null;
};
/** Null before the live editor is there. */
export const liveIn = (host: Element | null): Live | null => (host as MarkdownHost | null)?.[CONTROLS]?.live() ?? null;

/** How the page serves it, and its commands; undefined where it does no more. */
export const controlsOf = (host: Element | null) => (host as MarkdownHost | null)?.[CONTROLS];

/** When the signs are in sight, by the host's `symbols`. */
export const symbolsOf = (host: Element | null, prefix = controlsOf(host)?.prefix ?? ''): 'caret' | 'always' | 'never' => {
  const given = host?.getAttribute(`${prefix}symbols`) ?? null;
  return given === null || (prefix !== '' && given === 'false') ? 'caret' : given === 'never' ? 'never' : 'always';
};
