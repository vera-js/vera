/**
 * **What a tool asks of directives** (`@verajs/directives/compile`): `directiveRefuses`, which directives do nothing on an
 * element, `bindRefuses`, the bind's own rule, and the expression language's own compiler, with a `call` that answers the
 * names the language does not hold and a `missing` asked where a value is not there. An entry of its own because an
 * attribute has neither, so no page should carry it.
 */
import { compile, fail, FORBIDDEN_SEGMENTS, isId } from './expression-tier.js';
import type { AtCall, AtOperand, Read, Thunk } from './expression-tier.js';

export { bindRefuses } from './bind-refuses.js';
export type { BindTarget } from './bind-refuses.js';
export { directiveRefuses } from './directive-refuses.js';

/** Answers each call the language has no function for: its name as written, dots and all, and what its arguments came to. */
export type ExpressionCall = (name: string, args: unknown[]) => unknown;

/**
 * Asked where arithmetic (`+ - * / %`, the unary `-`) or a function of the language is about to work on `null` or `undefined`: `name` is the
 * operator or the function, `at` where it stands in the source. What it answers stands in for that value; it may throw.
 */
export type ExpressionMissing = (name: string, at: number) => unknown;

/** A dotted name's parts, where none is left out and none reaches a prototype. */
const partsOf = (word: string, at: number): string[] => {
  const parts = word.split('.');
  for (const part of parts) {
    if (part === '') fail('path-bad', at, 'expected a name');
    if (FORBIDDEN_SEGMENTS.has(part)) fail('name-forbidden', at, `"${part}" is not a legal path segment`);
  }
  return parts;
};

/** A field of an answer: own properties alone, as in every dotted read of the language. */
const field = (value: unknown, name: string): unknown =>
  value !== null && typeof value === 'object' && Object.hasOwn(value, name) ? (value as Record<string, unknown>)[name] : undefined;

const calling = (call: ExpressionCall): AtCall => (name, at, args, source, from) => {
  partsOf(name, at);
  const answer: Thunk = (read) => call(name, args.map((arg) => arg(read)));
  if (source[from] !== '.') return { thunk: answer, end: from };
  let end = from + 1;
  while (end < source.length && (isId(source[end]) || source[end] === '.')) end++;
  const names = partsOf(source.slice(from + 1, end), from);
  return { thunk: (read) => names.reduce(field, answer(read)), end };
};

/** The operators that have an answer of their own for `null` and `undefined`, so nothing is asked for a side of them. */
const SETTLED: ReadonlySet<string> = new Set(['==', '!=', '<', '<=', '>', '>=', '&&', '||', '??']);
const asking = (missing: ExpressionMissing): AtOperand => (name, at, operand) =>
  name === undefined || SETTLED.has(name) ? operand : (read) => operand(read) ?? missing(name, at);

/**
 * `compileExpression` of the pack, which also takes a `call`: `cms.page(slug).title` calls it with `cms.page` and the
 * slug, and reads a field of what it answers. The language's own functions stay its own.
 *
 * It has no limit on the length of `source`: the 4,096 characters are an attribute's. A tool that takes the text from somebody else sets one.
 *
 * @param source The expression
 * @param options `call`: answers every call the language has no function for; without it they are refused, as in the pack.
 *   `missing`: answers for each side of arithmetic, and each argument of the language's own functions, that is null or undefined; without it they are
 *   worked on as they are, so `'Dear ' + name` is "Dear null". Comparisons, `!`, `&&`, `||`, `??` and the ternary never ask, nor does an argument of `call`'s
 * @return A function from `read(segments, global)`, which answers a state path, to the expression's value
 */
export const compileExpression = (source: string, { call, missing }: { call?: ExpressionCall; missing?: ExpressionMissing } = {}): ((read: Read) => unknown) =>
  compile(source, 0, null, call && calling(call), missing && asking(missing)).thunk;
