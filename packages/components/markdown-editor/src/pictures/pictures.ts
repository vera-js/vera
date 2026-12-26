/**
 * **The pictures of a Markdown text, drawn in it**, for a plugin of `<vera-markdown-editor>`. The text is never changed: `![words](address)` is drawn as its picture while
 * the caret is not in it, and with the caret in it the text stands there too, with the picture behind it, so nothing under it jumps. A press selects the whole of it.
 *
 * What an address in the text means to the page, and whether it is loaded at all, is the page's to say.
 */
import { syntaxTree } from '@codemirror/language';
import { isolateHistory } from '@codemirror/commands';
import { Prec, RangeSet, StateEffect } from '@codemirror/state';
import type { Extension, Range } from '@codemirror/state';
import { Decoration, EditorView, keymap, ViewPlugin, WidgetType } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import type { MarkdownPlugin } from '../types.js';
import { readAddress, unescaped } from '../markdown-editor/address.js';
import { hostOf, symbolsOf } from '../markdown-editor/host-of.js';

/** Which pictures `pictures()` draws. */
export type PictureOptions = {
  /** The address to load for the one in the text; null draws none, and the text stays. Default: the same. */
  address?: ((written: string) => string | null) | undefined;
};
type Picture = { from: number; to: number; text: string; src: string; alt: string; title: string };
/** What a picture turned out to be, by its address: drawn again it has its room at once, and one that failed is not asked for again before its text was gone into and left. */
type Known = Map<string, readonly [width: number, height: number] | null>;

class Drawn extends WidgetType {
  readonly picture: Picture;
  /** Behind its text, which is in sight. */
  readonly isOpen: boolean;
  readonly known: Known;
  /** Selects the picture at a place, by where its text is then. */
  readonly press: (at: number, isOpen: boolean) => void;
  constructor(picture: Picture, isOpen: boolean, known: Known, press: Drawn['press']) {
    super();
    this.picture = picture;
    this.isOpen = isOpen;
    this.known = known;
    this.press = press;
  }
  override eq({ picture, isOpen }: Drawn): boolean {
    return isOpen === this.isOpen && picture.src === this.picture.src && (isOpen || picture.text === this.picture.text);
  }
  override toDOM(view: EditorView): HTMLElement {
    const { text, src, alt, title } = this.picture;
    const { known, isOpen, press } = this;
    const doc = view.dom.ownerDocument;
    const box = doc.createElement('span');
    box.setAttribute('data-vera-part', 'picture');
    /** One that cannot be shown is its text, where that is not there already: else there would be nothing to see, or to press. */
    const fail = (): void => {
      box.setAttribute('data-state', 'failed');
      box.textContent = isOpen ? '' : text;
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
      press(view.posAtDOM(box), isOpen);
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

/** An address is loaded once typing in it rests this long, or its text is left: each letter would ask a server for another one. */
const REST_MS = 600;
const rested = StateEffect.define<null>();

const drawing = ({ address: given = (written) => written }: PictureOptions): Extension => {
  const plugin = ViewPlugin.define(
    (view) => {
      const known: Known = new Map();
      const faulty = new Set<string>();
      /** An address half typed, `http://`, makes `new URL` throw: thrown on, it would end every picture, since CodeMirror drops a plugin that throws in an update. */
      const address = (written: string): string | null => {
        try {
          return given(written);
        } catch (error) {
          /** The page's own fault, told as a promise's and once for an address. */
          if (!faulty.has(written)) void Promise.reject(error);
          faulty.add(written);
          return null;
        }
      };
      let pictures = picturesIn(view, address);
      /** The addresses that may be loaded. */
      const asked = new Set(pictures.map(({ src }) => src));
      /** What stands behind the texts in sight, by where these begin: it stays while one types in them. */
      let behind = new Map<number, Picture>();
      let timer = 0;
      /** A change from outside would end a composition. */
      const rest = (): void => {
        win.clearTimeout(timer);
        timer = win.setTimeout(() => (view.composing ? rest() : view.dispatch({ effects: rested.of(null) })), REST_MS);
      };
      const win = view.dom.ownerDocument.defaultView as Window;
      const press = (at: number, open: boolean): void => {
        const its = pictures.find(({ from, to }) => (open ? to : from) === at);
        if (its !== undefined) view.dispatch({ selection: { anchor: its.from, head: its.to }, userEvent: 'select.pointer' });
        view.focus();
      };
      const made = {
        looks: Decoration.none as DecorationSet,
        /** Those drawn in place of their text. */
        over: Decoration.none as DecorationSet,
        update: (update: ViewUpdate): void => {
          const { docChanged, viewportChanged, selectionSet, focusChanged, startState, state, transactions } = update;
          if (docChanged) behind = new Map([...behind].map(([from, picture]) => [update.changes.mapPos(from, 1), picture]));
          const isRested = transactions.some(({ effects }) => effects.some((effect) => effect.is(rested)));
          if (docChanged || viewportChanged || syntaxTree(state) !== syntaxTree(startState)) pictures = picturesIn(view, address);
          else if (!isRested && !selectionSet && !focusChanged && !transactions.some(({ reconfigured }) => reconfigured)) return;
          pick(docChanged, isRested);
        },
        /** The picture that ends at a place, or begins at it, where its signs are never seen. In the text that is in sight a key takes a letter. */
        beside: (at: number, forward: boolean): Picture | undefined => (/*@__NOINLINE__*/ symbolsOf(/*@__NOINLINE__*/ hostOf(view)) !== 'never' ? undefined : [...behind.values()].find(({ from, to }) => (forward ? from : to) === at)),
        destroy: (): void => win.clearTimeout(timer),
      };
      const pick = (isTyped: boolean, isRested: boolean): void => {
        /** With no focus there is no caret, and `symbols` keeps every sign in sight. With `never` too the text is there at the caret: its address is written in it. */
        const { ranges } = view.state.selection;
        const always = /*@__NOINLINE__*/ symbolsOf(/*@__NOINLINE__*/ hostOf(view)) === 'always';
        const isOpen = ({ from, to }: Picture): boolean => always || (view.hasFocus && ranges.some((range) => range.from <= to && range.to >= from));
        const looks: Range<Decoration>[] = [];
        const over: Range<Decoration>[] = [];
        const open = pictures.filter(isOpen);
        for (const { src } of open) {
          if (asked.has(src)) continue;
          if (isRested || !isTyped) asked.add(src);
          else rest();
        }
        const was = behind;
        behind = new Map();
        for (const picture of pictures) {
          const { from, to, src } = picture;
          if (open.includes(picture)) {
            const its = asked.has(src) ? picture : was.get(from);
            if (its === undefined) continue;
            behind.set(from, its);
            looks.push(Decoration.widget({ widget: new Drawn(its, true, known, press), side: 1 }).range(to));
          } else {
            asked.add(src);
            /** Its text was gone into: a lost connection may be back. */
            if (was.has(from) && known.get(src) === null) known.delete(src);
            over.push(Decoration.replace({ widget: new Drawn(picture, false, known, press) }).range(from, to));
          }
        }
        made.looks = Decoration.set(looks, true);
        made.over = Decoration.set(over, true);
      };
      pick(false, false);
      return made;
    },
    { decorations: ({ looks }) => looks },
  );
  /** With `never` a picture is one thing: the key right beside it takes it whole. */
  const take = (forward: boolean) => (view: EditorView): boolean => {
    const { main, ranges } = view.state.selection;
    const its = view.state.readOnly || !main.empty || ranges.length > 1 ? undefined : view.plugin(plugin)?.beside(main.head, forward);
    if (its === undefined) return false;
    view.dispatch({ changes: { from: its.from, to: its.to }, scrollIntoView: true, userEvent: forward ? 'delete.forward' : 'delete.backward', annotations: isolateHistory.of('full') });
    return true;
  };
  return [
    plugin,
    Prec.high(keymap.of([{ key: 'Backspace', run: take(false) }, { key: 'Delete', run: take(true) }])),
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
