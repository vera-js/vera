/**
 * **Markdown that looks like what it says while it is written.** Every look is a decoration over the text, never a change to it: words
 * get a `data-vera-part` and a class, and the signs around them are out of sight until the caret is in what they belong to. The ranges out of
 * sight are atomic, so an arrow key never stops inside one.
 *
 * Two passes, so a caret move walks no tree: `marksOf` reads the visible text's tree when the text, the tree or the view moved, and `shown` picks
 * from its list by where the selection is.
 */
import { syntaxTree } from '@codemirror/language';
import { Facet, RangeSet } from '@codemirror/state';
import type { EditorState, Extension, Range, SelectionRange } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import { TaskBox } from './task-box.js';
import type { Symbols } from '../types.js';

export const symbolsShown = Facet.define<Symbols, Symbols>({ combine: ([given = 'caret']) => given });

const words = (part: string): Decoration => Decoration.mark({ class: `vera-markdown-${part}`, attributes: { 'data-vera-part': part } });
/** The part a look of `marksOf` gives. */
export const partOf = (look: Decoration): string => (look.spec as { attributes: Record<string, string> }).attributes['data-vera-part'];
const line = (part: string): Decoration => Decoration.line({ class: `vera-markdown-${part}`, attributes: { 'data-vera-part': part } });

/** The parser's name for what is styled, and our part. */
const WORDS: Record<string, Decoration> = {
  StrongEmphasis: words('bold'),
  Emphasis: words('italic'),
  Strikethrough: words('strike'),
  InlineCode: words('code'),
  Link: words('link'),
  Autolink: words('link'),
};
const LINES: Record<string, Decoration> = {
  ATXHeading1: line('heading-1'),
  ATXHeading2: line('heading-2'),
  ATXHeading3: line('heading-3'),
  ATXHeading4: line('heading-4'),
  ATXHeading5: line('heading-5'),
  ATXHeading6: line('heading-6'),
  SetextHeading1: line('heading-1'),
  SetextHeading2: line('heading-2'),
  FencedCode: line('code-block'),
  CodeBlock: line('code-block'),
  Blockquote: line('quote'),
};
const HIDDEN = Decoration.replace({});
/** Read in the direction of its own first letter. A line with no letter (an empty one, a divider) goes the way of the whole text. */
const OWN_WAY = Decoration.line({ attributes: { dir: 'auto' } });
/** Where the textarea has a `dir` of its own, every line goes that way. */
const ownWay = (state: EditorState): boolean => state.facet(EditorView.contentAttributes).some((each) => typeof each === 'object' && each.dir === 'auto');

/** A sign that goes out of sight, and what it belongs to: with the caret in that, it is there. */
export type Sign = {
  from: number;
  to: number;
  owner: [from: number, to: number];
  /** What is drawn in its place, where something is. */
  box?: TaskBox;
  /** The `## ` a heading's line begins with. */
  opens?: boolean;
};
type Marks = {
  looks: Range<Decoration>[];
  signs: Sign[];
};

/** The signs of these belong to the whole node they are in. */
const INLINE_SIGN = /^(?:EmphasisMark|StrikethroughMark|CodeMark|LinkMark|URL|LinkTitle)$/;
/** An image keeps its signs: with no picture drawn, hiding them would leave a caption that looks like text. */
const OWNER = /^(?:StrongEmphasis|Emphasis|Strikethrough|InlineCode|Link|Autolink)$/;

/** What stands between `from` and `to`: the looks, and the signs that may go. */
export const marksOf = (state: EditorState, from: number, to: number): Marks => {
  const looks: Range<Decoration>[] = [];
  const signs: Sign[] = [];
  /** A line inside two blocks of one kind (a quote in a quote) is decorated once. */
  const lined = new Set<string>();
  syntaxTree(state).iterate({
    from,
    to,
    enter: ({ name, from: start, to: end, node }) => {
      if (Object.hasOwn(WORDS, name) && end > start) looks.push(WORDS[name].range(start, end));
      if (Object.hasOwn(LINES, name)) {
        const last = state.doc.lineAt(Math.min(end, to)).number;
        for (let number = state.doc.lineAt(Math.max(start, from)).number; number <= last; number++) {
          const at = state.doc.line(number).from;
          const key = `${name} ${at}`;
          if (!lined.has(key)) looks.push(LINES[name].range(at));
          lined.add(key);
        }
      }
      if (name === 'HeaderMark') {
        const { from: first, to: last } = state.doc.lineAt(start);
        /** The underline of a heading written with one stays: it is a line of its own. */
        if (node.parent?.name.startsWith('ATX') !== true) return;
        /** With the space between it and the words; more of them are there to see, and to take out. */
        const opens = node.parent.from === start;
        const text = state.sliceDoc(opens ? end : first, opens ? last : start);
        const space = opens ? (/^[ \t]?/.exec(text) as RegExpExecArray)[0].length : (/[ \t]*$/.exec(text) as RegExpExecArray)[0].length;
        signs.push({ from: opens ? start : start - space, to: opens ? end + space : end, owner: [first, last], opens });
      } else if (name === 'TaskMarker')
        /** A long line's first words are name enough. */
        signs.push({ from: start, to: end, owner: [start, end], box: new TaskBox(state.sliceDoc(start + 1, end - 1) !== ' ', state.sliceDoc(end, Math.min(state.doc.lineAt(end).to, end + 200)).trim(), state.readOnly) });
      else if (name === 'Escape') signs.push({ from: start, to: start + 1, owner: [start, end] });
      else if (INLINE_SIGN.test(name)) {
        const owner = node.parent;
        if (owner === null || !OWNER.test(owner.name)) return;
        /** A bare address in a link's brackets is the words: only what stands in parentheses goes. */
        if (owner.name === 'Autolink' && name === 'URL') return;
        /** `[words][name]` and `[words]` say where they lead somewhere else: their signs stay. */
        if (owner.name === 'Link' && owner.getChild('URL') === null) return;
        signs.push({ from: start, to: end, owner: [owner.from, owner.to] });
      }
    },
  });
  /** The space before a title is nobody's node, so a link's tail goes as one piece, from `]` to `)`. */
  return { looks, signs: joined(signs).filter((sign) => !state.sliceDoc(sign.from, sign.to).includes('\n')) };
};

/** Signs of one owner with nothing but a space between them, as one. One that comes to cross a line stays in sight: a view may not hide a line break. */
const joined = (signs: Sign[]): Sign[] => {
  const found: Sign[] = [];
  for (const sign of signs.filter(({ from, to }) => to > from).sort((a, b) => a.from - b.from || a.to - b.to)) {
    const last = found[found.length - 1];
    if (last !== undefined && last.owner[0] === sign.owner[0] && last.owner[1] === sign.owner[1] && sign.from - last.to <= 1 && sign.from >= last.to && last.from > sign.owner[0])
      last.to = sign.to;
    else found.push({ ...sign });
  }
  return found;
};

/** The signs out of sight: those whose owner no selection touches. */
export const hiddenSigns = (signs: readonly Sign[], ranges: readonly SelectionRange[]): Sign[] =>
  signs.filter(({ owner: [from, to] }) => !ranges.some((range) => range.from <= to && range.to >= from));

/**
 * Those that are never seen, with `symbols="never"`: all but the signs of what has no words yet, `****` or `[](/a)`, which would be nothing to see or to
 * press, a `#` that no space has made a heading, and those of what the caret is in a sign of, as in an address one types between its brackets.
 */
export const unseenSigns = ({ doc, selection }: EditorState, signs: readonly Sign[]): Sign[] => {
  const written = signs.filter(({ from, to }) => selection.ranges.some(({ head }) => head > from && head < to)).map(({ owner }) => owner.join());
  return signs.filter(({ from, to, owner: [start, end], opens, box }) => {
    if (written.includes(`${start},${end}`)) return false;
    /** A task's `[ ]` is all sign, and there is a box to see and to press in its place. */
    if (box !== undefined) return true;
    return opens === undefined ? signs.reduce((rest, sign) => rest - Math.max(0, Math.min(end, sign.to) - Math.max(start, sign.from)), end - start) > 0 : !opens || to < end || /\s/.test(doc.sliceString(from, to));
  });
};

/** Those on the line of a place, for `./unseen`. A task's box is no sign there: it is drawn, and pressed. */
export const unseenAt = (state: EditorState, at: number): Sign[] => {
  const { from, to } = state.doc.lineAt(at);
  return unseenSigns(state, marksOf(state, from, to).signs).filter(({ box }) => box === undefined);
};

type Drawn = {
  looks: DecorationSet;
  hidden: DecorationSet;
};

/** The looks over the visible text, and the signs out of sight. Those around the caret are in sight, so nothing beside a composition changes. */
const plugin = ViewPlugin.fromClass(
  class implements Drawn {
    looks: DecorationSet = Decoration.none;
    hidden: DecorationSet = Decoration.none;
    signs: Sign[] = [];
    /** What `hidden` was made of, so a caret move that shows and hides nothing makes no new set. */
    key = '';
    constructor(view: EditorView) {
      this.read(view);
    }
    update(update: ViewUpdate): void {
      const { view, state, startState } = update;
      if (update.docChanged || update.viewportChanged || syntaxTree(state) !== syntaxTree(startState) || state.readOnly !== startState.readOnly || ownWay(state) !== ownWay(startState)) {
        this.key = '';
        this.read(view);
      } else if (update.selectionSet || update.focusChanged || state.facet(symbolsShown) !== startState.facet(symbolsShown)) this.pick(view);
    }
    read(view: EditorView): void {
      const looks: Range<Decoration>[] = [];
      this.signs = [];
      const { doc } = view.state;
      const own = ownWay(view.state);
      for (const { from, to } of view.visibleRanges) {
        const marks = marksOf(view.state, from, to);
        looks.push(...marks.looks);
        this.signs.push(...marks.signs);
        for (let at = from; own && at <= to; ) {
          const each = doc.lineAt(at);
          if (/\p{L}/u.test(each.text)) looks.push(OWN_WAY.range(each.from));
          at = each.to + 1;
        }
      }
      this.looks = Decoration.set(looks, true);
      this.pick(view);
    }
    pick(view: EditorView): void {
      const { state } = view;
      /** Without focus there is no caret to show them for. */
      const shown = state.facet(symbolsShown);
      const signs = shown === 'always' ? [] : shown === 'never' ? unseenSigns(state, this.signs) : /*@__NOINLINE__*/ hiddenSigns(this.signs, view.hasFocus ? state.selection.ranges : []);
      const key = signs.map(({ from, to }) => `${from}-${to}`).join();
      if (key === this.key && key !== '') return;
      this.key = key;
      this.hidden = Decoration.set(
        signs.map(({ from, to, box }) => (box === undefined ? HIDDEN : Decoration.replace({ widget: box })).range(from, to)),
        true,
      );
    }
  },
);

/** The live look, as one extension. */
export const styling = (): Extension => [
  plugin,
  EditorView.perLineTextDirection.of(true),
  EditorView.decorations.of((view) => view.plugin(plugin)?.looks ?? Decoration.none),
  EditorView.decorations.of((view) => view.plugin(plugin)?.hidden ?? Decoration.none),
  EditorView.atomicRanges.of((view) => view.plugin(plugin)?.hidden ?? RangeSet.empty),
];
