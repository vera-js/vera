/**
 * **The pictures of a Markdown text, drawn in it**, for a plugin of `<vera-markdown-editor>`. The text is never changed: `![words](address)` is drawn as its picture while
 * the caret is not in it, and with the caret in it the text stands there too, with the picture behind it, so nothing under it jumps. A press selects the whole of it.
 *
 * What an address in the text means to the page, and whether it is loaded at all, is the page's to say.
 */
import { syntaxTree } from '@codemirror/language';
import { RangeSet } from '@codemirror/state';
import type { Extension, Range } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import type { MarkdownPlugin } from '../element.js';
import { readAddress, unescaped } from '../markdown-editor/address.js';
import { hostOf } from '../markdown-editor/host-of.js';

export type PictureOptions = {
  /** The address to load for the one in the text; null draws none, and the text stays. Default: the same. */
  address?: ((written: string) => string | null) | undefined;
};
type Picture = { from: number; to: number; text: string; src: string; alt: string; title: string };
/** What a picture turned out to be, by its address: drawn again it has its room at once, and one that failed is not asked for at each letter. */
type Known = Map<string, readonly [width: number, height: number] | null>;

class Drawn extends WidgetType {
  readonly picture: Picture;
  readonly known: Known;
  constructor(picture: Picture, known: Known) {
    super();
    this.picture = picture;
    this.known = known;
  }
  override eq({ picture }: Drawn): boolean {
    return picture.text === this.picture.text && picture.src === this.picture.src;
  }
  override toDOM(view: EditorView): HTMLElement {
    const { text, src, alt, title } = this.picture;
    const { known } = this;
    const doc = view.dom.ownerDocument;
    const box = doc.createElement('span');
    box.setAttribute('data-vera-part', 'picture');
    /** One that cannot be shown is its text: with no words of its own there would be nothing to see, or to press. */
    const fail = (): void => {
      box.setAttribute('data-state', 'failed');
      box.textContent = text;
    };
    const size = known.get(src);
    if (size === null) fail();
    else {
      const picture = doc.createElement('img');
      picture.alt = alt;
      picture.title = title;
      picture.draggable = false;
      if (size !== undefined) [picture.width, picture.height] = size;
      picture.addEventListener('load', () => {
        /** One with no size of its own, some SVG, says 0. */
        if (picture.naturalWidth > 0) known.set(src, [picture.naturalWidth, picture.naturalHeight]);
        view.requestMeasure();
      });
      picture.addEventListener('error', () => {
        known.set(src, null);
        fail();
        view.requestMeasure();
      });
      picture.src = src;
      box.append(picture);
    }
    /** Where it stands is asked at the press: an edit above it has moved it since it was drawn. */
    box.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const at = view.posAtDOM(box);
      /** Behind its text while that is in sight, and in its place when it is not. */
      const from = view.state.sliceDoc(at, at + text.length) === text ? at : Math.max(0, at - text.length);
      view.dispatch({ selection: { anchor: from, head: Math.min(from + text.length, view.state.doc.length) }, userEvent: 'select.pointer' });
      view.focus();
    });
    return box;
  }
  override ignoreEvent(): boolean {
    return true;
  }
}

/** The pictures whose address stands in the text itself, between the view's edges. */
const picturesIn = ({ state, visibleRanges }: EditorView, address: (written: string) => string | null): Picture[] => {
  const found: Picture[] = [];
  for (const range of visibleRanges)
    syntaxTree(state).iterate({
      ...range,
      enter: ({ name, from, to, node }) => {
        const url = name === 'Image' ? node.getChild('URL') : null;
        /** The end of a picture is in the next range too where a fold stands in it. */
        if (url === null || found.some((each) => each.from === from)) return;
        const src = address(readAddress(state.sliceDoc(url.from, url.to)));
        const text = state.sliceDoc(from, to);
        const words = node.getChildren('LinkMark')[1]!;
        const title = node.getChild('LinkTitle');
        /** A view may not draw over a line break. */
        if (src !== null && src !== '' && !text.includes('\n'))
          found.push({ from, to, text, src, alt: unescaped(state.sliceDoc(from + 2, words.from)), title: title === null ? '' : unescaped(state.sliceDoc(title.from + 1, title.to - 1)) });
      },
    });
  return found;
};

const drawing = ({ address = (written) => written }: PictureOptions): Extension => {
  const plugin = ViewPlugin.define(
    (view) => {
      const known: Known = new Map();
      let pictures = picturesIn(view, address);
      const made = {
        looks: Decoration.none as DecorationSet,
        /** Those drawn in place of their text. */
        over: Decoration.none as DecorationSet,
        update: (update: ViewUpdate): void => {
          const { docChanged, viewportChanged, selectionSet, focusChanged, startState, state, transactions } = update;
          if (docChanged || viewportChanged || syntaxTree(state) !== syntaxTree(startState)) pictures = picturesIn(view, address);
          else if (!selectionSet && !focusChanged && !transactions.some(({ reconfigured }) => reconfigured)) return;
          pick();
        },
      };
      const pick = (): void => {
        /** With no focus there is no caret, and `symbols` keeps every sign in sight. */
        const { ranges } = view.state.selection;
        const isOpen = ({ from, to }: Picture): boolean => hostOf(view)?.hasAttribute('symbols') === true || (view.hasFocus && ranges.some((range) => range.from <= to && range.to >= from));
        const looks: Range<Decoration>[] = [];
        const over: Range<Decoration>[] = [];
        for (const picture of pictures) {
          const widget = new Drawn(picture, known);
          if (isOpen(picture)) looks.push(Decoration.widget({ widget, side: 1 }).range(picture.to));
          else over.push(Decoration.replace({ widget }).range(picture.from, picture.to));
        }
        made.looks = Decoration.set(looks, true);
        made.over = Decoration.set(over, true);
      };
      pick();
      return made;
    },
    { decorations: ({ looks }) => looks },
  );
  return [
    plugin,
    EditorView.decorations.of((view) => view.plugin(plugin)?.over ?? Decoration.none),
    EditorView.atomicRanges.of((view) => view.plugin(plugin)?.over ?? RangeSet.empty),
    EditorView.theme({
      '[data-vera-part=picture] img': { display: 'inline-block', maxInlineSize: '100%', maxBlockSize: '20em', inlineSize: 'auto', blockSize: 'auto', verticalAlign: 'bottom', cursor: 'default' },
      '[data-vera-part=picture][data-state=failed]': { opacity: '.75' },
    }),
  ];
};

/** `editor.plugins = [pictures({ address: (written) => new URL(written, 'https://my.site/posts/').href })]`. */
export const pictures = (options: PictureOptions = {}): MarkdownPlugin & Required<Pick<MarkdownPlugin, 'extensions'>> => ({ name: 'pictures', extensions: () => drawing(options) });
