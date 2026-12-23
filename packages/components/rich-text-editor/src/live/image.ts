/**
 * **Images**: a figure, its picture and a caption the user writes, with alt text, as Gutenberg's Image block is. In the HTML it is
 * `<figure><img src alt><figcaption>…</figcaption></figure>`; a bare `<img>` read from a text or a paste becomes one with no caption, and
 * the page's own is written back bare until it has one. The address is held to a link's rules (http, https or relative), so a document can never make the picture load a script.
 *
 * `image` (its value is the address) puts a figure after the block the caret is in, or in the place of an empty one, with the caret in its
 * caption; `image-alt` (its value is the words) sets the alt text of the figure chosen or the caret is in. The page's own picker or field
 * runs them, as it does `link`.
 *
 * **Uploads** are the page's: `editor.upload = (file) => Promise<address>`. An image file pasted or dropped on the text is handed to it,
 * and the address it answers is put in by `image`, so the page is asked as for a button. Without `upload`, a pasted file is the engine's.
 */
import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { Node as ProseNode } from 'prosemirror-model';
import { misuse } from '@verajs/shared-utils';
import type { RichTextPlugin } from '../element.js';
import { PROSE } from '../diagnostics.js';
import { isPictureData, isSafeAddress } from './markup-check.js';

/** An address a picture may load: a link's rules, less mailto and tel, which load nothing. */
const isPictureAddress = (value: string): boolean => value.trim() !== '' && isSafeAddress(value) && !/^\s*(?:mailto|tel):/i.test(value);
/** In a document, a picture written in the address itself too: the page's text may have one. A paste loses it before this, and the `image` command takes none. */
const isPicture = (value: string): boolean => isPictureAddress(value) || isPictureData(value);

const SRC = {
  validate: (value: unknown) => {
    if (typeof value !== 'string' || !isPicture(value)) throw new RangeError(misuse('src', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value']('a picture loads from http, https or a relative address')));
  },
};
const ALT = {
  default: '',
  /** None at all is not the same as an empty one: this says the picture is nothing to read out, and none that nobody said. */
  validate: (value: unknown) => {
    if (value !== null && typeof value !== 'string') throw new RangeError(misuse('alt', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value']('alt text is text')));
  },
};

/** The picture's address and words from an `<img>`, or false where it has none a picture may load. */
const pictureOf = (img: Element | null): { src: string; alt: string | null } | false => {
  const src = img?.getAttribute('src') ?? '';
  return img !== null && src !== '' && isPicture(src) ? { src, alt: img.getAttribute('alt') } : false;
};

/** The figure the selection is on or in, with its position, or null. */
const figureAt = (state: EditorState): { pos: number; node: ProseNode } | null => {
  const { selection } = state;
  const chosen = (selection as { node?: ProseNode }).node;
  if (chosen?.type.name === 'figure') return { pos: selection.from, node: chosen };
  const { $from } = selection;
  return $from.parent.type.name === 'figure' ? { pos: $from.before(), node: $from.parent } : null;
};

export const image: RichTextPlugin = {
  name: 'image',
  nodes: {
    figure: {
      group: 'block',
      content: 'inline*',
      attrs: { src: SRC, alt: ALT },
      defining: true,
      selectable: true,
      draggable: true,
      keeps: { inner: ['img', 'figcaption'] },
      parseDOM: [
        {
          tag: 'figure',
          getAttrs: (dom) => pictureOf((dom as HTMLElement).querySelector('img')),
          /** The caption is the content; a figure with none has an empty one. */
          contentElement: (dom) => (dom as HTMLElement).querySelector('figcaption') ?? (dom as HTMLElement).ownerDocument.createElement('figcaption'),
        },
        { tag: 'img', getAttrs: (dom) => pictureOf(dom as HTMLElement) },
      ],
      toDOM: (node) => ['figure', ['img', { src: node.attrs.src as string, alt: node.attrs.alt as string | null }], ['figcaption', 0]],
    },
  },
  commands: {
    image: (value) => (state, dispatch) => {
      const type = state.schema.nodes.figure;
      if (type === undefined || value === undefined || !isPictureAddress(value)) return false;
      const { $from } = state.selection;
      if ($from.depth === 0) return false;
      const top = $from.before(1);
      const block = state.doc.child($from.index(0));
      /** An empty paragraph is taken; else the figure goes after the block. */
      const empty = block.type.name === 'paragraph' && block.content.size === 0;
      const at = empty ? top : top + block.nodeSize;
      if (dispatch !== undefined) {
        const figure = type.create({ src: value });
        const tr = empty ? state.tr.replaceWith(at, at + block.nodeSize, figure) : state.tr.insert(at, figure);
        dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1)).scrollIntoView());
      }
      return true;
    },
    'image-alt': (value) => (state, dispatch) => {
      const found = figureAt(state);
      if (found === null || value === undefined || found.node.attrs.alt === value) return false;
      dispatch?.(state.tr.setNodeAttribute(found.pos, 'alt', value));
      return true;
    },
  },
  active: { image: (state) => figureAt(state) !== null },
};

export type UploadingOptions = {
  /** The page's upload, read when a file comes: null where it has none. */
  upload: (file: File) => Promise<string> | null;
  /** A command by its name, as a button's press runs it: the page is asked first. */
  run: (name: string, value?: string) => boolean;
};

/** The image files of a paste or a drop. */
const picturesOf = (data: DataTransfer | null): File[] => [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));

/** Nothing: a refused upload is the page's to say. */
const ignore = (): void => {};

/**
 * The files after the first to the page's upload, in order, each its own: one refused leaves the next to come in. Each address is put in by
 * `image` where the caret is then, unless the editor has gone (released, the textarea kept) before the page answered.
 */
const send = (view: EditorView, first: Promise<string>, rest: readonly File[], { upload, run }: UploadingOptions): void => {
  const put = (address: string): void => {
    if (!view.isDestroyed) run('image', address);
  };
  let chain = first.then(put, ignore);
  /** Each step caught on its own: an upload that throws for one file, the page's own bug, leaves the next and no rejection unhandled. */
  for (const file of rest) chain = chain.then(() => (view.isDestroyed ? undefined : upload(file)?.then(put, ignore))).then(undefined, ignore);
};

/** The page's upload for the first file, then the rest: false, and nothing done, where the page has no upload. */
const start = (view: EditorView, files: readonly File[], options: UploadingOptions, before?: () => void): boolean => {
  const first = files[0] === undefined ? null : options.upload(files[0]);
  if (first === null) return false;
  before?.();
  /*@__NOINLINE__*/ send(view, first, files.slice(1), options);
  return true;
};

export const uploading = (options: UploadingOptions): Plugin =>
  new Plugin({
    props: {
      handlePaste: (view, event) => start(view, picturesOf(event.clipboardData), options),
      /** Where it was let go: the caret goes there once the page has taken the first file, so a drop it has no upload for is the engine's. */
      handleDrop: (view: EditorView, event) =>
        start(view, picturesOf(event.dataTransfer), options, () => {
          const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
          if (at !== null) view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(at.pos))));
        }),
    },
  });

