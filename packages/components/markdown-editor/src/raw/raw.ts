/**
 * **Stretches of the page's own language in the text**, such as `{{ title }}`, for a plugin of <vera-markdown-editor>: nothing in them is read as Markdown, the caret goes over one in
 * a step, and a key takes it out whole. The page's own reader says where each ends.
 *
 * To the parser a stretch is an `Entity`, which it knows already as a piece of text that is one thing: the commands for looks, a copy and the signs that are typed take it as that.
 */
import { syntaxTree } from '@codemirror/language';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { MarkdownPlugin } from '../types.js';

/** What `raw` is told of a page's own language. */
export type RawOptions = {
  /** What a stretch begins with, such as `{{`. */
  opens: string;
  /** Where the one that begins at `from` ends, behind its last character, or null where it is none. A `\` right before a `|` is left out of `text`: a table's cell needs it there. */
  end: (text: string, from: number) => number | null;
};

/** The most openings of one paragraph that are asked about and are none: a line of nothing else would ask as often as it is long. */
const MOST = 200;
const WHOLE = Decoration.mark({});

const atomic = ViewPlugin.fromClass(
  class {
    set: DecorationSet;
    constructor(view: EditorView) {
      this.set = this.read(view);
    }
    update({ docChanged, viewportChanged, view, state, startState }: ViewUpdate): void {
      if (docChanged || viewportChanged || syntaxTree(state) !== syntaxTree(startState)) this.set = this.read(view);
    }
    read({ state, visibleRanges }: EditorView): DecorationSet {
      return Decoration.set(
        visibleRanges.flatMap(({ from, to }) => {
          const found: ReturnType<typeof WHOLE.range>[] = [];
          syntaxTree(state).iterate({ from, to, enter: ({ name, from: start, to: end }) => void (name === 'Entity' && state.sliceDoc(start, start + 1) !== '&' && found.push(WHOLE.range(start, end))) });
          return found;
        }),
        true,
      );
    }
  },
  { provide: (plugin) => EditorView.atomicRanges.of((view) => view.plugin(plugin)?.set ?? Decoration.none) },
);

export const raw = ({ opens, end }: RawOptions): MarkdownPlugin => {
  /** The paragraph that is read: its text without the `\` of its bars, where these were, how many of them are passed, and how many openings were none. It is read from left to right, once. */
  let last = { text: '', read: '', cut: [] as number[], passed: 0, none: 0, from: 0 };
  let isTold = false;
  /** The place where it ends, and the bars in it. */
  const endOf = (text: string, from: number): [to: number, bars: number[]] | null => {
    if (last.text !== text || from <= last.from) {
      const cut = [...text.matchAll(/\\\|/g)].map(({ index }) => index);
      last = { text, read: cut.length === 0 ? text : text.replace(/\\\|/g, '|'), cut, passed: 0, none: 0, from };
    }
    last.from = from;
    const { read, cut } = last;
    if (last.none >= MOST) return null;
    while (cut[last.passed] < from) last.passed++;
    const start = from - last.passed;
    let answer: number | null = null;
    try {
      answer = end(read, start);
    } catch (error) {
      /** The editor goes on, and the text is Markdown. */
      if (!isTold) console.error('%s', diagnostic('markdown-editor', 'raw()', 'markdown-editor-raw-end', __DEV__ && PROSE['markdown-editor-raw-end']()), error);
      isTold = true;
    }
    if (!Number.isInteger(answer) || answer! < start + opens.length || answer! > read.length || read.slice(start, answer!).includes('\n')) {
      last.none++;
      return null;
    }
    let upto = last.passed;
    while (cut[upto] - upto < answer!) upto++;
    return [answer! + upto, cut.slice(last.passed, upto)];
  };
  return {
    name: 'raw',
    syntax: {
      parseInline: [
        {
          name: 'Raw',
          before: 'Escape',
          parse: (cx, _next, pos) => {
            const { text, offset } = cx;
            const at = pos - offset;
            /** A `\` before it is the page's to read. */
            const from = text[at] === '\\' ? at + 1 : at;
            if (!text.startsWith(opens, from)) return -1;
            const found = endOf(text, from);
            if (found === null) return -1;
            const [to, bars] = found;
            return cx.addElement(cx.elt('Entity', pos, offset + to, bars.map((each) => cx.elt('Escape', offset + each, offset + each + 2))));
          },
        },
      ],
    },
    extensions: () => atomic,
  };
};
