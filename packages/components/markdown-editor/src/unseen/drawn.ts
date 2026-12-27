/**
 * **What a line begins with, drawn as a page draws it**, for `symbols="never"`: a list's sign is a bullet, or its number, a quote's a bar, `---` a line across, and the
 * `===` under a heading is out of sight. Decorations over the text, which stays the Markdown it is.
 *
 * A reader hears the words of the line alone: the bullet is hidden from it, and the bar is CSS.
 */
import { syntaxTree } from '@codemirror/language';
import { StateField } from '@codemirror/state';
import type { EditorState, Extension, Range } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import type { Sign } from '../live/styling.js';
import { front as frontField, frontAt, isGap } from './gaps.js';

/** A line's own sign. For the keys a task's is `- [ ] ` in one, though its box is drawn by itself: `ends` is where what is drawn here ends. */
export interface LineSign extends Sign {
  ends: number;
  /** What stands in its place; '' is nothing. */
  drawn: string;
  /** `---`: nothing opens by it, and it goes in one piece. */
  isRule?: boolean;
  /** A quote's sign on a line after its first: the quote went on, so Backspace there brings the two lines together. */
  goesOn?: boolean;
  /** The underline of a heading, with the line break before it. */
  isUnder?: boolean;
}
/** The words of a heading that is underlined, and its underline with the line break before it. */
type Underline = { from: number; to: number; start: number };

/** `---` and more of it, as it is typed. */
export const DIVIDER = /^([-*_])(?:[ \t]*\1)*[ \t]*$/;
/** Up to four spaces after a sign are its own; more of them are code. */
const SPACE = /^(?:[ \t]{1,4}(?![ \t])|[ \t])/;

/** The signs the lines from `from` to `to` begin with, in their order. */
export const lineSignsOf = (state: EditorState, from: number, to: number): LineSign[] => {
  const { doc } = state;
  const { head } = state.selection.main;
  const front = frontAt(state);
  const signs: LineSign[] = [];
  const add = (start: number, end: number, drawn: string, more: Partial<LineSign> = {}): void => {
    const line = doc.lineAt(start);
    const last = signs[signs.length - 1];
    /** The space a list is set in by goes with its sign. */
    let first = last !== undefined && last.from >= line.from && !last.isRule ? last.to : line.from;
    if (doc.sliceString(first, start).trim() !== '') first = start;
    signs.push({ from: first, to: end, ends: end, owner: [first, line.to], opens: true, drawn, ...more });
  };
  syntaxTree(state).iterate({
    from,
    to,
    enter: ({ name, from: start, to: end, node }) => {
      if (start < from || end > to || start < front) return;
      const { to: last, text, from: first } = doc.lineAt(end);
      if (name === 'HorizontalRule') {
        const own = signs[signs.length - 1];
        const at = own !== undefined && own.from >= first ? own.to : first;
        /** With the caret in it, it is `**|**`, bold on nothing yet. */
        if (head <= at || head >= last) signs.push({ from: at, to: last, ends: last, owner: [at, last], drawn: '', isRule: true });
      } else if (name === 'QuoteMark') {
        const before = first > 0 ? doc.lineAt(first - 1) : null;
        add(start, text[end - first] === ' ' ? end + 1 : end, '', { goesOn: before !== null && node.parent !== null && node.parent.from < first && before.text.trim() !== '' });
      } else if (name === 'ListMark') {
        const space = SPACE.exec(text.slice(end - first))?.[0].length;
        /** `-` alone is not a list to who is typing it. */
        if (space === undefined) return;
        const task = node.parent?.getChild('Task')?.getChild('TaskMarker');
        const words = task && /^\s?/.exec(doc.sliceString(task.to, last))![0].length + task.to;
        add(start, words ?? end + space, words === undefined ? (/\d/.test(text[start - first]) ? doc.sliceString(start, end) : '•') : '', { ends: end + space });
      }
    },
  });
  return signs;
};

/** The underlined headings. One whose underline the caret is in is being typed: a `-` under words may be a list's yet. */
const underlinesOf = (state: EditorState): Underline[] => {
  const found: Underline[] = [];
  const { head } = state.selection.main;
  const front = frontAt(state);
  syntaxTree(state).iterate({
    enter: ({ name, from, node }) => {
      if (!name.startsWith('SetextHeading')) return !/^(?:Paragraph|Table|FencedCode|CodeBlock|HTMLBlock|ATXHeading\d)$/.test(name);
      const mark = node.getChildren('HeaderMark').at(-1);
      if (mark === undefined || from < front) return false;
      const line = state.doc.lineAt(mark.from);
      if (line.from > from && !(head >= line.from && head <= line.to)) found.push({ from: line.from - 1, to: line.to, start: from });
      return false;
    },
  });
  return found;
};
type Hidden = { found: Underline[]; set: DecorationSet };
const hiddenOf = (state: EditorState): Hidden => {
  const found = underlinesOf(state);
  return { found, set: Decoration.set(found.map(({ from, to }) => Decoration.replace({}).range(from, to))) };
};
/** A state field: a decoration over a line break may not come from a view plugin. */
const underlines = StateField.define<Hidden>({
  create: hiddenOf,
  update: (was, { state, startState, docChanged, selection }) => (docChanged || selection !== undefined || syntaxTree(state) !== syntaxTree(startState) ? hiddenOf(state) : was),
  provide: (field) => [EditorView.decorations.from(field, ({ set }) => set), EditorView.atomicRanges.of((view) => view.state.field(field).set)],
});
/** An underline as a sign of its heading, for the rules. */
export const underlineSigns = (state: EditorState): (Sign & Partial<LineSign>)[] => state.field(underlines).found.map(({ from, to, start }) => ({ from, to, owner: [start, to], isUnder: true }));

class Drawn extends WidgetType {
  readonly what: string;
  constructor(what: string) {
    super();
    this.what = what;
  }
  override eq({ what }: Drawn): boolean {
    return what === this.what;
  }
  override toDOM(view: EditorView): HTMLElement {
    const doc = view.dom.ownerDocument;
    if (this.what === '') {
      const rule = doc.createElement('hr');
      rule.setAttribute('data-vera-part', 'divider');
      return rule;
    }
    const sign = doc.createElement('span');
    sign.setAttribute('data-vera-part', 'bullet');
    /** A number is the text's own, and is read. */
    if (this.what === '•') sign.setAttribute('aria-hidden', 'true');
    sign.textContent = this.what;
    return sign;
  }
  override ignoreEvent(): boolean {
    return false;
  }
}

const drawnIn = (view: EditorView): DecorationSet => {
  const { state } = view;
  const { doc } = state;
  const made: Range<Decoration>[] = [];
  for (const { from, to } of view.visibleRanges) {
    const lines = new Map<number, { quotes: number; lists: number }>();
    for (const { from: start, ends, drawn, isRule, opens } of lineSignsOf(state, from, to)) {
      if (ends > start) made.push(Decoration.replace(isRule === true || drawn !== '' ? { widget: new Drawn(drawn) } : {}).range(start, ends));
      if (opens !== true) continue;
      const { from: first } = doc.lineAt(start);
      const its = lines.get(first) ?? { quotes: 0, lists: 0 };
      if (doc.sliceString(start, ends).includes('>')) its.quotes++;
      else its.lists = Math.max(its.lists + 1, levelOf(state, ends));
      lines.set(first, its);
    }
    for (let at = from; at <= to; ) {
      const { number, from: start, to: end } = doc.lineAt(at);
      if (isGap(state, number)) made.push(Decoration.line({ attributes: { 'data-vera-gap': '' } }).range(start));
      at = end + 1;
    }
    for (const [at, { quotes, lists }] of lines) made.push(Decoration.line({ attributes: { 'data-vera-drawn': lists > 0 ? 'item' : 'quote', style: `--_vera-quotes:${quotes};--_vera-lists:${lists}` } }).range(at));
  }
  return Decoration.set(made, true);
};
/** How many lists a place is in. */
const levelOf = (state: EditorState, at: number): number => {
  let level = 0;
  for (let node = syntaxTree(state).resolveInner(at, -1).parent; node !== null; node = node.parent) if (/^(?:Bullet|Ordered)List$/.test(node.name)) level++;
  return level;
};

/** On a line whose look goes with the caret: one that may be a divider, and an empty one. */
const isAtOwn = (state: EditorState): boolean => /^(?:[\s>]*|\s*([-*_])(?:[ \t]*\1)*[ \t]*)$/.test(state.doc.lineAt(state.selection.main.head).text);

const plugin = ViewPlugin.fromClass(
  class {
    set: DecorationSet;
    constructor(view: EditorView) {
      this.set = drawnIn(view);
    }
    update({ view, docChanged, viewportChanged, selectionSet, state, startState }: ViewUpdate): void {
      if (docChanged || (selectionSet && (isAtOwn(state) || isAtOwn(startState))) || viewportChanged || syntaxTree(state) !== syntaxTree(startState)) this.set = drawnIn(view);
    }
  },
  { decorations: ({ set }) => set, provide: (own) => EditorView.atomicRanges.of((view) => view.plugin(own)?.set.update({ filter: (from, to) => to > from }) ?? Decoration.none) },
);

/** By two numbers of the line's own: how many quotes and lists it is in. */
const LOOK = EditorView.theme({
  '.cm-line[data-vera-drawn]': {
    paddingInlineStart: 'calc(6px + var(--_vera-quotes)*1em + var(--_vera-lists)*1.5em)',
    background: 'repeating-linear-gradient(to right,color-mix(in srgb,currentcolor 35%,transparent) 0 3px,transparent 3px 1em) 6px 0/calc(var(--_vera-quotes)*1em) 100% no-repeat',
  },
  '.cm-line[data-vera-drawn]:dir(rtl)': {
    background: 'repeating-linear-gradient(to left,color-mix(in srgb,currentcolor 35%,transparent) 0 3px,transparent 3px 1em) calc(100% - 6px) 0/calc(var(--_vera-quotes)*1em) 100% no-repeat',
  },
  '.cm-line[data-vera-gap]': { lineHeight: '.6' },
  '.cm-line[data-vera-gap] .cm-widgetBuffer': { blockSize: '0' },
  /** The words of a second line stand under those of the first. */
  '.cm-line[data-vera-drawn=item]': { textIndent: '-1.5em' },
  '[data-vera-part=bullet]': { display: 'inline-block', boxSizing: 'border-box', minInlineSize: '1.5em', paddingInlineEnd: '.35em', textIndent: '0' },
  '[data-vera-part=divider]': { display: 'inline-block', inlineSize: 'calc(100% - 4px)', margin: '0', verticalAlign: 'middle', border: '0', borderBlockStart: '1px solid currentcolor' },
});

export const drawn: Extension = [frontField, underlines, plugin, LOOK];
