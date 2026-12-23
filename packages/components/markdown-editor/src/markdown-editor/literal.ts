/**
 * **Where signs are themselves and no writing**: code, an address, an HTML tag, front matter. By the editor's own tree, and by a look at what stands before
 * the place, since what is still being written is not in the tree yet.
 */
import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import { frontOf } from './lines.js';

/** `Script` and the two after it are what an HTML block holds that is no text. */
const LITERAL = /Code|URL|Autolink|Tag|Attribute|Comment|Instruction|Script|Style|Textarea|Link(?:Reference|Title|Label)/;
/** Begun and not ended, in the block's text up to the place. */
const UNFINISHED = [
  /** `](address "a title`; a pair of brackets or a title may be in it. */
  /\]\((?:[^()"]|"[^"]*"|\([^()"]*\))*(?:"[^"]*|\([^()"]*)?$/,
  /** `[words][name`, and a wiki's `[[name`. */
  /[[\]]\[[^\]]*$/,
  /** `[name]: address "a title`. A footnote (`[^1]: `) is writing. */
  /^\s*\[[^\]^][^\]]*\]:\s*(?:\S*|\S+\s+(?:["'(][^]*)?)$/,
  /** A tag; its attributes may have a `>` in them. */
  /<[a-z/!?](?:[^<>"']|"[^"]*"|'[^']*')*(?:"[^"]*|'[^']*)?$/i,
  /<!--(?![^]*-->)/,
  /<(code|kbd|samp|pre)\b[^>]*>(?![^]*<\/\1)/i,
  /** An address with no signs around it goes on to the next space. */
  /(?:\w:\/\/|\bwww\.|\b(?:mailto|xmpp):|[\w.+-]@)\S*$/i,
];

/** A whole `[name]: address`: its title may stand in the line under it. */
const UNTITLED = /^\s*\[[^\]^][^\]]*\]:\s*\S+\s*$/;
/** A backtick in one of these is no code's. */
const OPAQUE = /<[^<>]*>|(?:\w:\/\/|\bwww\.)[^\s<]*/g;
/** Whether a run of backticks waits for its other half: until it comes, what follows may be code. */
const inTicks = (text: string): boolean => {
  let open = '';
  for (const [run] of text.matchAll(/\\[^]|`+/g)) {
    /** In code a backslash is itself, so there it hides no backtick. */
    if (run[0] === '\\') open = open === '`' && run === '\\`' ? '' : open;
    else if (open === '') open = run;
    else if (open === run) open = '';
  }
  return open !== '';
};

/** Front matter, also while its closing `---` is still to come: then up to the first empty line. */
const inFront = (state: EditorState, at: number): boolean => {
  if (state.sliceDoc(0, 3) !== '---') return false;
  const end = frontOf(state.doc.toString());
  return end > 0 ? at < end : /^---[ \t]*\n/.test(state.sliceDoc(0, at)) && !/\n[ \t]*\n/.test(state.sliceDoc(0, at));
};

/** Whether a sign at `at`, which is in the text already, is itself. */
export const isLiteral = (state: EditorState, at: number): boolean => {
  const tree = ensureSyntaxTree(state, at + 1, 20) ?? syntaxTree(state);
  let { from } = state.doc.lineAt(at);
  let block = false;
  for (let node: ReturnType<typeof tree.resolveInner> | null = tree.resolveInner(at, 1); node !== null; node = node.parent) {
    if (LITERAL.test(node.name)) return true;
    /** A table is read by its lines: nothing goes on from one to the next. */
    if (node.name === 'Table') block = true;
    if (!block && node.type.is('LeafBlock')) [from, block] = [Math.min(from, node.from), true];
  }
  const above = from === 0 ? null : state.doc.lineAt(from - 1);
  const text = state.sliceDoc(above !== null && UNTITLED.test(above.text) ? above.from : from, at);
  return inTicks(text) || inTicks(text.replace(OPAQUE, '')) || UNFINISHED.some((sign) => sign.test(text)) || /*@__NOINLINE__*/ inFront(state, at);
};
