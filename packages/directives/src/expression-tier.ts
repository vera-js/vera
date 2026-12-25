/**
 * The expression tier. A STANDALONE ADDITIVE ENTRY:
 * this file imports nothing from the engine at runtime (type imports erase), and reaches it only
 * through the connector `wireDirectives` hands seams to — the renderer's additive-entry rule, so
 * the CDN two-bundle case cannot create a second engine.
 *
 * The grammar: literals · paths (`a.b`, `@page`, `!x`) · STRICT equality (`==`/`!=` carry
 * ===-semantics — state is typed data, there is no loose mode) · comparisons · `&&`/`||` · `??` (in parentheses beside
 * those two, as in JavaScript) · unary
 * `!`/`-` · arithmetic `+ - * / %` · ternary · parentheses · array and object literals (objects
 * null-prototyped) · calls into PURE_FUNCTIONS only. Calm math is the contract: an unknown key
 * reads `undefined`, arithmetic on it yields NaN, division by zero yields Infinity — never a
 * throw at evaluation time.
 *
 * THUNK-COMPILED, not interpreted per run: parse once into a tree of tiny closures, cached by
 * source string. CSP-safe (no Function, no eval), deterministic (the PURE set holds no clock and
 * no randomness), and the tokenizer is hand-rolled and linear — no regex ever touches author
 * input, so the ReDoS class is structurally absent.
 *
 * The base grammar in `./parse.js` is this file's LITTLE TWIN — same key tokens, same object
 * shape (values here may be `{ kind: 'expr', thunk }` nodes the engine's evaluate hands back to
 * `evalExpr`). Change one grammar's surface and visit the other.
 */
import { bridge } from './bridge.js';
import type { Parsed, ParsedObject } from './parse.js';
import { startsCustomProperty, FORBIDDEN_KEYS } from './parse.js';
import type { EngineConnector, EngineSeams } from './types.js';

/** Answers a state path by its segments; `global` for one written with `@`. */
export type Read = (segments: string[], global: boolean) => unknown;
/** A compiled expression, run with what reads its paths. */
export type Thunk = (read: Read) => unknown;
/** `./compile.ts`'s part: what stands at a call the language has no function for, from its name to where reading goes on. */
export type AtCall = (name: string, at: number, args: readonly Thunk[], source: string, from: number) => { thunk: Thunk; end: number };
/** `./compile.ts`'s part too: may wrap an operand of `name`, any operator of two sides, the unary `-` or a function, at `at`. No name: the function isn't the language's. */
export type AtOperand = (name: string | undefined, at: number, operand: Thunk) => Thunk;
/** Without one an operand is the very closure it was, so evaluating asks nothing more. */
const asIs: AtOperand = (_name, _at, operand) => operand;
type ExprNode = { kind: 'expr'; thunk: Thunk; src: string };

export const fail = (code: string, at: number, message: string): never => {
  throw Object.assign(new Error(message), { code, at });
};

/**
 * The deterministic pure set — v1 keeps it small and boring on purpose: same page, same state,
 * same result is an agent-facing promise, so no clock, no randomness, no locale.
 */
const PURE: Record<string, ((...args: unknown[]) => unknown) | undefined> = {
  abs: (n) => Math.abs(Number(n)),
  min: (...ns) => Math.min(...ns.map(Number)),
  max: (...ns) => Math.max(...ns.map(Number)),
  round: (n) => Math.round(Number(n)),
  floor: (n) => Math.floor(Number(n)),
  ceil: (n) => Math.ceil(Number(n)),
  len: (v) => (typeof v === 'string' || Array.isArray(v) ? v.length : NaN),
  upper: (v) => String(v ?? '').toUpperCase(),
  lower: (v) => String(v ?? '').toLowerCase(),
};

/**
 * **NO PROTOTYPE, because this lookup ends in a CALL.**
 *
 * `PURE[word]` on a plain object answers for every `Object.prototype` member, so an authored
 * expression could dispatch one. Measured before this line existed: `constructor(1)` returned `"1"`
 * — it called `Object` — `toString(1)` returned `"[object Undefined]"`, and `valueOf(1)` RAN and
 * threw. The promise above, calls into the pure set only, was not kept.
 *
 * The dispatch is DETACHED (`fn(...)`, not `PURE[word](...)`), so `this` is `undefined` and the
 * `__defineGetter__` family throws before it can install anything — measured, and the reason this
 * was a broken contract rather than an escape. With no prototype there is nothing to answer for,
 * and an unknown name reaches the ordinary `unknown-action` path.
 *
 * Set AFTER the literal rather than building on `Object.create(null)`, so the arrow parameters keep
 * their contextual types.
 */
Object.setPrototypeOf(PURE, null);

/**
 * The dangerous-name denylist, parse-time — one answer with the renderer/spread matrix. The engine's
 * own-property read already refuses the prototype chain; this refuses the SPELLING, so a hostile
 * path never even compiles.
 *
 * **Taken from the shared grammar rather than redeclared.** This file kept its own identical `Set`
 * while `parseValue` refused nothing at all, so the two tiers disagreed about what a legal key IS
 * for as long as both existed — and the disagreement was invisible, because each was internally
 * consistent.
 */
const FORBIDDEN = FORBIDDEN_KEYS;

/**
 * **PATH SEGMENTS refuse more than keys do, and deliberately.** `a.constructor.constructor('…')` is
 * the classic sandbox escape, so a path may not name `constructor` or `prototype` even though an
 * object KEY may — a key is an own property on a null-prototype object and reaches nothing.
 */
export const FORBIDDEN_SEGMENTS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

const SOURCE_MAX = 4096;
const DEPTH_MAX = 24;

const isIdStart = (c: string) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_' || c === '$';
export const isId = (c: string) => isIdStart(c) || (c >= '0' && c <= '9') || c === '-';
const isDigit = (c: string) => c >= '0' && c <= '9';

export const compile = (source: string, from = 0, stopAt: string | null = null, atCall?: AtCall, atOperand = asIs): { thunk: Thunk; end: number } => {
  let i = from;
  const done = () => i >= source.length;
  const ws = () => {
    while (!done() && (source[i] === ' ' || source[i] === '\t' || source[i] === '\n' || source[i] === '\r')) i++;
  };
  const peek = () => source[i];
  const eat = (text: string) => {
    if (source.startsWith(text, i)) {
      i += text.length;
      return true;
    }
    return false;
  };

  const primary = (depth: number): Thunk => {
    if (depth > DEPTH_MAX) fail('expr-too-deep', i, `nesting deeper than ${DEPTH_MAX}`);
    ws();
    if (done()) fail('expr-empty', i, 'expected a value');
    const c = peek();
    if (eat('(')) {
      const inner = ternary(depth + 1);
      ws();
      if (!eat(')')) fail('expr-unclosed-paren', i, 'expected ")"');
      return inner;
    }
    if (eat('!')) {
      const operand = primary(depth + 1);
      return (read) => !operand(read);
    }
    if (c === '-' && !isDigit(source[i + 1])) {
      const at = i++;
      const operand = atOperand('-', at, primary(depth + 1));
      return (read) => -Number(operand(read));
    }
    if (c === "'" || c === '"') {
      i++;
      const start = i;
      while (!done() && peek() !== c) i++;
      if (done()) fail('string-unterminated', start, 'unterminated string');
      const text = source.slice(start, i);
      i++;
      return () => text;
    }
    if (c === '-' || isDigit(c)) {
      const start = i;
      if (c === '-') i++;
      while (!done() && isDigit(peek())) i++;
      if (peek() === '.') {
        i++;
        while (!done() && isDigit(peek())) i++;
      }
      const n = Number(source.slice(start, i));
      if (!Number.isFinite(n)) fail('number-bad', start, 'not a number');
      return () => n;
    }
    if (eat('[')) {
      const items: Thunk[] = [];
      ws();
      if (!eat(']'))
        for (;;) {
          items.push(ternary(depth + 1));
          ws();
          if (eat(',')) continue;
          if (eat(']')) break;
          fail('array-unterminated', i, 'expected "," or "]"');
        }
      return (read) => items.map((t) => t(read));
    }
    if (eat('{')) {
      const entries: Array<[string, Thunk]> = [];
      ws();
      if (!eat('}'))
        for (;;) {
          ws();
          const start = i;
          const q = source[i];
          const quoted = q === "'" || q === '"';
          if (quoted) {
            i++;
            while (!done() && peek() !== q) i++;
            i++;
          } else while (!done() && (isId(peek()) || peek() === '.' || peek() === '@')) i++;
          /** Sliced INSIDE the quotes. This carried a `.replace(/^['"]…/)` since before the quoted
           *  key was handled anywhere else, which made the file's own no-regex promise at the top
           *  false the whole time — the ReDoS class was still absent (that pattern cannot
           *  backtrack), but the SENTENCE was not true, and the next reader trusts the sentence. */
          const key = quoted ? source.slice(start + 1, i - 1) : source.slice(start, i);
          if (!key) fail('object-bad-key', start, 'expected a key');
          if (FORBIDDEN.has(key)) fail('name-forbidden', start, `"${key}" is not a legal key`);
          ws();
          if (!eat(':')) fail('object-missing-colon', i, `expected ":" after "${key}"`);
          /**
           * **A repeated key is refused, not resolved.** This reader silently took the LAST value
           * while the base grammar and `parseObject` both refused with `object-duplicate-key`, so
           * `{ a: 1, a: 2 }` meant two different things one tier apart. Choosing a winner is the
           * engine guessing at an intent nobody expressed — API versus recovery.
           */
          if (entries.some(([seen]) => seen === key)) fail('object-duplicate-key', start, `"${key}" appears twice`);
          entries.push([key, ternary(depth + 1)]);
          ws();
          if (eat(',')) continue;
          if (eat('}')) break;
          fail('object-unterminated', i, 'expected "," or "}"');
        }
      return (read) => {
        const out: Record<string, unknown> = Object.create(null);
        for (const [k, t] of entries) out[k] = t(read);
        return out;
      };
    }
    if (c === '@' || isIdStart(c)) {
      const global = eat('@');
      const start = i;
      while (!done() && (isId(peek()) || peek() === '.')) i++;
      const word = source.slice(start, i);
      if (!word) fail('path-bad', start, 'expected a name');
      if (!global) {
        if (word === 'true') return () => true;
        if (word === 'false') return () => false;
        if (word === 'null') return () => null;
      }
      ws();
      /** A call — PURE functions only, with the names listed when one is unknown. A dotted one is `atCall`'s alone. */
      if (!global && peek() === '(' && (atCall || !word.includes('.'))) {
        const fn = PURE[word];
        /**
         * **An unknown name is not a parse failure any more — it is an ACTION, resolved when it
         * runs.** A registry is dynamic and a parse-time snapshot of one is wrong by construction:
         * an autoloaded pack registering an action after a template was parsed would have found its
         * own name permanently unknown. The refusal moved to call time, where it can also say
         * whether the name is missing or merely used in a place actions may not run.
         */
        i++;
        const args: Thunk[] = [];
        ws();
        if (!eat(')'))
          for (;;) {
            args.push(atOperand(fn && word, start, ternary(depth + 1)));
            ws();
            if (eat(',')) continue;
            if (eat(')')) break;
            fail('call-unterminated', i, 'expected "," or ")"');
          }
        if (!fn && atCall) {
          const { thunk, end } = atCall(word, start, args, source, i);
          i = end;
          return thunk;
        }
        return fn
          ? (read) => fn(...args.map((t) => t(read)))
          : (read) => runAction(word, args.map((t) => t(read)));
      }
      const segments = word.split('.');
      for (const seg of segments)
        if (FORBIDDEN_SEGMENTS.has(seg)) fail('name-forbidden', start, `"${seg}" is not a legal path segment`);
      return (read) => read(segments, global);
    }
    return fail('expr-unexpected', i, `unexpected "${c}"`);
  };

  /** The logical operators of the chain being read, up to its parentheses: `??` (1) or `||` and `&&` (2). JavaScript has no order between the two. */
  let logical = 0;

  const binary = (depth: number, min: number): Thunk => {
    let left = primary(depth);
    for (;;) {
      ws();
      /** `===`/`!==` get a TEACHING refusal — `==` already carries strict semantics here, and one
       *  spelling per meaning is the grammar's whole promise (the vocabulary is agent-facing). */
      if (source.startsWith('===', i) || source.startsWith('!==', i))
        fail('strict-spelling', i, `"${source.slice(i, i + 3)}" is not needed — == and != are already strict here`);
      const op =
        eat('==') ? '==' : eat('!=') ? '!=' : eat('<=') ? '<=' : eat('>=') ? '>=' :
        peek() === '<' ? (i++, '<') : (peek() === '>' && stopAt !== '>') ? (i++, '>') :
        eat('&&') ? '&&' : eat('||') ? '||' : eat('??') ? '??' :
        eat('+') ? '+' : (peek() === '-' && source[i + 1] !== '-') ? (i++, '-') :
        eat('*') ? '*' : (peek() === '/' ? (i++, '/') : eat('%') ? '%' : null);
      if (op === null) return left;
      const prec = op === '||' || op === '??' ? 1 : op === '&&' ? 2 : op === '==' || op === '!=' ? 3 :
        op === '<' || op === '<=' || op === '>' || op === '>=' ? 4 :
        op === '+' || op === '-' ? 5 : 6;
      if (prec < min) {
        /** Not ours at this level — back the cursor up and let the caller take it. */
        i -= op.length;
        return left;
      }
      if (prec < 3) {
        const kind = op === '??' ? 1 : 2;
        if (logical === 3 - kind) fail('nullish-mixed', i - 2, '"??" beside "||" or "&&" needs parentheses, as in JavaScript');
        logical = kind;
      }
      const at = i - op.length;
      const right = atOperand(op, at, binary(depth + 1, prec + 1));
      const l = atOperand(op, at, left);
      left =
        op === '||' ? (r) => l(r) || right(r)
        : op === '??' ? (r) => l(r) ?? right(r)
        : op === '&&' ? (r) => l(r) && right(r)
        : op === '==' ? (r) => l(r) === right(r)
        : op === '!=' ? (r) => l(r) !== right(r)
        : op === '<' ? (r) => (l(r) as number) < (right(r) as number)
        : op === '<=' ? (r) => (l(r) as number) <= (right(r) as number)
        : op === '>' ? (r) => (l(r) as number) > (right(r) as number)
        : op === '>=' ? (r) => (l(r) as number) >= (right(r) as number)
        : op === '+' ? (r) => (l(r) as number) + (right(r) as number)
        : op === '-' ? (r) => (l(r) as number) - (right(r) as number)
        : op === '*' ? (r) => (l(r) as number) * (right(r) as number)
        : op === '/' ? (r) => (l(r) as number) / (right(r) as number)
        : (r) => (l(r) as number) % (right(r) as number);
    }
  };

  const ternary = (depth: number): Thunk => {
    const around = logical;
    logical = 0;
    const cond = binary(depth, 0);
    logical = around;
    ws();
    if (!eat('?')) return cond;
    const then = ternary(depth + 1);
    ws();
    if (!eat(':')) fail('ternary-missing-colon', i, 'expected ":"');
    const other = ternary(depth + 1);
    return (read) => (cond(read) ? then(read) : other(read));
  };

  const thunk = ternary(0);
  ws();
  if (stopAt === null && i < source.length) fail('expr-trailing', i, `unexpected "${source[i]}"`);
  return { thunk, end: i };
};

/* ── the attribute-value parser (superset of ./parse.js — objects same shape, values richer) ── */

const cache = new Map<string, Parsed>();
const CACHE_MAX = 2000;

const exprNode = (source: string, from: number, stopAt: string | null): { node: Parsed; end: number } => {
  const { thunk, end } = compile(source, from, stopAt);
  const src = source.slice(from, end).trim();
  return { node: { kind: 'expr', thunk, src } as unknown as Parsed, end };
};

const parseTier = (source: string): Parsed => {
  const hit = cache.get(source);
  if (hit !== undefined) return hit;
  if (source.length > SOURCE_MAX) fail('value-too-long', 0, `value is ${source.length} chars; the cap is ${SOURCE_MAX}`);
  let out: Parsed;
  let i = 0;
  while (source[i] === ' ' || source[i] === '\t' || source[i] === '\n') i++;
  if (source[i] === '{') out = parseObject(source, i).node;
  else out = exprNode(source, 0, null).node;
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(source, out);
  return out;
};

/** The braced object: keys are tokens (same rules as the base grammar), values are EXPRESSIONS. */
const parseObject = (source: string, from: number): { node: ParsedObject; end: number } => {
  let i = from + 1; // {
  const out: ParsedObject = Object.create(null);
  const ws = () => {
    while (i < source.length && (source[i] === ' ' || source[i] === '\t' || source[i] === '\n' || source[i] === '\r')) i++;
  };
  ws();
  if (source[i] === '}') return { node: out, end: i + 1 };
  for (;;) {
    ws();
    const start = i;
    /**
     * **A QUOTED KEY IS A KEY** — `{ 'open': false }`, which JS accepts and this reader did not.
     * The THIRD copy of this rule (the comment below has always said so): the shared grammar and
     * the expression tier's own object reader both take quoted keys, and this one refused them, so
     * `data-vd-state="{ 'open': false }"` died with `object-bad-key` while the identical value
     * parsed everywhere else. Fixed 2026-09-14 alongside the shared grammar — one defect, three
     * addresses.
     */
    const quote = source[i];
    /**
     * **A QUOTED KEY IS A KEY** — `{ 'open': false }`, which JS accepts and this reader refused,
     * so `data-vd-state="{ 'open': false }"` died with `object-bad-key` while the identical value
     * parsed in the shared grammar and in the expression tier's own object reader above. The THIRD
     * copy of this rule; the comment below has always said it was written out three times.
     *
     * Scanned past and stripped, matching the sibling reader rather than branching the whole key
     * computation — measured, the branching shape cost 48 B gzipped here and this one costs 20.
     */
    const quoted = quote === "'" || quote === '"';
    if (quoted) { i++; while (i < source.length && source[i] !== quote) i++; i++; }
    else {
      if (source[i] === '@') i++;
      /** A custom property is a key: `{ --x: p.x }`. Same rule the base grammar uses — see
       *  `startsCustomProperty`, which exists because this was written out three times. */
      if (startsCustomProperty(source, i)) { i++; while (i < source.length && isId(source[i])) i++; }
      else if (isDigit(source[i])) while (i < source.length && isDigit(source[i])) i++;
      else if (isIdStart(source[i])) while (i < source.length && (isId(source[i]) || source[i] === '.')) i++;
    }
    /** Sliced INSIDE the quotes rather than stripped afterwards — this file promises at the top
     *  that no regex touches author input, and a `.replace(/^['"]…/)` here would make that false. */
    const key = quoted ? source.slice(start + 1, i - 1) : source.slice(start, i);
    if (!key || key === '@') fail('object-bad-key', start, 'expected a key');
    /**
     * The THIRD copy of the dangerous-name rule, and the one that was missing. This reader is the
     * `data-vd-state` path, so `{ __proto__: { … } }` reached the carrier here and nowhere else —
     * the expression tier above refused it and the shared grammar now does too, which left exactly
     * this reader as the way in.
     */
    if (FORBIDDEN.has(key)) fail('name-forbidden', start, `"${key}" is not a legal key`);
    ws();
    if (source[i] !== ':') fail('object-missing-colon', i, `expected ":" after "${key}"`);
    i++;
    ws();
    let v: { node: Parsed; end: number };
    if (source[i] === '{') v = parseObject(source, i);
    else v = exprNode(source, i, '}');
    if (key in out) fail('object-duplicate-key', i, `"${key}" appears twice`);
    out[key] = v.node;
    i = v.end;
    ws();
    if (source[i] === ',') {
      i++;
      continue;
    }
    if (source[i] === '}') return { node: out, end: i + 1 };
    fail('object-unterminated', i, 'expected "," or "}"');
  }
};

/* ── the connector ────────────────────────────────────────────────────────────────────────── */

/** `wireDirectives([expressions])` — the tier installs through the engine's seams. */
/**
 * The engine's action resolver and the element an expression is being evaluated FOR.
 *
 * The tier cannot own actions: they receive a `Ctx`, which only the engine can build, and the
 * additive rule means this file imports nothing from it at runtime. So the engine hands the
 * resolver over at wiring time, and the element travels the same way the evaluator already does —
 * ambient for the duration of one synchronous evaluation, exactly like the engine's own event
 * trigger, rather than threaded through every thunk that will never look at it.
 */
let resolve: EngineSeams['action'];
let evaluatingFor: Element | null = null;

const runAction = (name: string, args: unknown[]): unknown => {
  /**
   * No resolver means this tier is being used on its own — `compileExpression` in a test or a tool.
   * Answering `undefined` there would make `alert(1)` evaluate to nothing quietly, which is a worse
   * answer than the parse failure this replaced.
   */
  if (!resolve) {
    const error = new Error(name) as Error & { code?: string; refused?: string[] };
    error.code = 'unknown-action';
    /** The engine's mark of a refusal of ours (`thrown.ts`). */
    error.refused = [name, ''];
    throw error;
  }
  return resolve(name, args, evaluatingFor);
};

const connectExpressions: EngineConnector = (seams) => {
  seams.setParse(parseTier);
  resolve = seams.action;
  seams.setEvalExpr((node, read, el) => {
    const outer = evaluatingFor;
    evaluatingFor = el;
    try {
      return (node as ExprNode).thunk(read);
    } finally {
      evaluatingFor = outer;
    }
  });
};

/** The expressions tier, callable by either host (`bridge.ts`). */
export const expressions = bridge('expressions', connectExpressions);

/** Exported for the corpus and for anyone building tooling on the grammar. */
export const compileExpression = (source: string): ((read: Read) => unknown) => compile(source, 0, null).thunk;
