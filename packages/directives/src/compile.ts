/**
 * **What a tool asks of directives** (`@verajs/directives/compile`): `directiveRefuses`, which directives do nothing on an
 * element, `bindRefuses`, the bind's own rule, and the
 * expression language's own compiler, with a `call` that answers the names the language does not hold. An entry of its
 * own because an attribute has no such call, so no page should carry it.
 */
import { compile, fail, FORBIDDEN_SEGMENTS, isId } from './expression-tier.js';
import type { AtCall, Read, Thunk } from './expression-tier.js';

export { bindRefuses } from './bind-refuses.js';
export type { BindTarget } from './bind-refuses.js';
export { directiveRefuses } from './directive-refuses.js';

/** Answers each call the language has no function for: its name as written, dots and all, and what its arguments came to. */
export type ExpressionCall = (name: string, args: unknown[]) => unknown;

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

/**
 * `compileExpression` of the pack, which also takes a `call`: `cms.page(slug).title` calls it with `cms.page` and the
 * slug, and reads a field of what it answers. The language's own functions stay its own.
 *
 * @param source The expression
 * @param options `call`: answers every call the language has no function for; without it they are refused, as in the pack
 * @return A function from `read(segments, global)`, which answers a state path, to the expression's value
 */
export const compileExpression = (source: string, { call }: { call?: ExpressionCall } = {}): ((read: Read) => unknown) =>
  compile(source, 0, null, call && calling(call)).thunk;
