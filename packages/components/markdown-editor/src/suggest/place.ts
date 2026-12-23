/**
 * **Where a trigger stands at the caret, and what a typed text finds**. No DOM: an editor's state in, places and items out.
 */
import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import { BEFORE_TRIGGER, fold, matching } from '@verajs/components-utils';
import { frontOf, lineAt } from '../markdown-editor/lines.js';

/** What opens a menu, and where it may. */
export type SuggestSign = {
  /** The sign: `/`, `:`, `@`, `[[`. */
  open: string;
  /** What it must begin: a word (the default), the line's words, or nothing. */
  begins?: 'word' | 'line' | 'anywhere' | undefined;
  /** Also in code, an address, an HTML tag and front matter. */
  inCode?: boolean | undefined;
  /** What is typed after it may have spaces in it. */
  spaces?: boolean | undefined;
  /** How many characters after it open the menu. Default: 0. */
  min?: number | undefined;
};
/** A sign in the text: where it begins, and what stands between it and the caret. */
export type SuggestPlace<Sign> = { trigger: Sign; from: number; text: string };

/** The most characters after a sign: a line may be a picture as data, a megabyte with a slash in every hundred. */
const LONGEST = 100;
const CODE = /Code|URL|Autolink|Link(?:Reference|Title|Label)/;
/** An address or a tag that is still being written, so the tree has none yet. */
const UNFINISHED = /\]\([^()]*$|<[a-z/!][^<>]*$/i;

const isCode = (state: EditorState, line: string, at: number): boolean => {
  if (UNFINISHED.test(line)) return true;
  const tree = ensureSyntaxTree(state, at + 1, 20) ?? syntaxTree(state);
  for (let node: ReturnType<typeof tree.resolveInner> | null = tree.resolveInner(at, 1); node !== null; node = node.parent) if (CODE.test(node.name)) return true;
  return state.sliceDoc(0, 3) === '---' && at < frontOf(state.doc.toString());
};

const mayBegin = (line: string, at: number, begins: SuggestSign['begins']): boolean => {
  if (begins === 'anywhere') return true;
  if (begins === 'line') return lineAt(line, 0).words === at;
  /** Signs of a look in front of it are no letters: `**@ann**`. */
  let start = at;
  while (start > 0 && '*_~'.includes(line[start - 1])) start--;
  return start === 0 || BEFORE_TRIGGER.test(line[start - 1]);
};

/** The sign nearest before the caret, of two at one place the longer; null where there is none, or nothing may be written. */
export const placeAt = <Sign extends SuggestSign>(state: EditorState, triggers: readonly Sign[]): SuggestPlace<Sign> | null => {
  const { main, ranges } = state.selection;
  if (ranges.length > 1 || !main.empty || state.readOnly) return null;
  const whole = state.doc.lineAt(main.head);
  const line = whole.text.slice(0, main.head - whole.from);
  let found: SuggestPlace<Sign> | null = null;
  for (const trigger of triggers) {
    const { open, spaces = false, min = 0 } = trigger;
    if (open === '') continue;
    for (let at = line.lastIndexOf(open); at >= Math.max(0, line.length - open.length - LONGEST); at = at === 0 ? -1 : line.lastIndexOf(open, at - 1)) {
      const from = whole.from + at;
      if (found !== null && (from < found.from || (from === found.from && open.length <= found.trigger.open.length))) break;
      const text = line.slice(at + open.length);
      if (!spaces && /\s/.test(text)) break;
      if (text.length < min || /^\s/.test(text) || !mayBegin(line, at, trigger.begins) || (trigger.inCode !== true && isCode(state, line.slice(0, at), from))) continue;
      found = { trigger, from, text };
      break;
    }
  }
  return found;
};

/** A space before each word, whatever parts them: `thumbs_up` is two. */
const parted = (text: string, language: string | undefined): string => ` ${fold(text, language).replace(/[\s_-]+/g, ' ')}`;

/** The items a typed text finds, in their own order: those with a word that begins with each typed one, and only where none has, those that hold it anywhere. */
export const foundIn = <Item extends { label: string; words?: readonly string[] | undefined }>(items: readonly Item[], typed: string, language: string | undefined): Item[] => {
  const asked = parted(typed, language).trim();
  if (asked === '') return [...items];
  const rows = items.map((item) => ({ item, text: parted([item.label, ...(item.words ?? [])].join(' '), language) }));
  const held = matching(rows, asked, language);
  const begun = held.filter(({ text }) => asked.split(' ').every((word) => text.includes(` ${word}`)));
  return (begun.length > 0 ? begun : held).map(({ item }) => item);
};
