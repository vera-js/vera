/**
 * The shared value grammar's types — one `types.ts` at the import-graph root, per
 * CODE-PRINCIPLES §1.
 *
 * `@verajs/shared-utils` is never published; both `@verajs/directives` and `@verajs/motion` inline
 * it, which is exactly why these shapes need one home. Two packages that agree about a grammar by
 * each keeping a copy of its types agree only until one of them is edited.
 */

/**
 * A parse failure, as the SHAPE it is rather than a class — an ordinary `Error` with `code` and
 * `at` assigned onto it (the same refusal shape `@verajs/autoloader` uses). No subclass, so
 * nothing has to survive bundling or cross a realm boundary intact: a caller tests `error.code`,
 * never `instanceof`.
 *
 * `code` is the stable name a caller converts into its own diagnostic — the directives engine
 * turns it straight into a rejection — and `at` is the index into the SOURCE STRING, not a line
 * or column, because the source is one attribute's value.
 */
export interface ValueError extends Error {
  code: string;
  at: number;
}

/**
 * A REFERENCE the author wrote, parsed and not yet resolved — `open`, `user.name`, `@count`,
 * `!draft`. The parser deliberately stops here: what a path reads depends on the element it is
 * evaluated for, so resolution belongs to the consumer (`ctx.eval`), and the same parsed value is
 * cached and reused across every element that shares the attribute text.
 *
 * `global` is the `@` prefix — the page store rather than the nearest carrier. `negate` counts the
 * `!`s and is already reduced to a boolean, so `!!open` arrives as `negate: false` rather than as
 * something a consumer has to unwind. `segments` is the dotted name pre-split, never empty.
 *
 * `true`, `false` and `null` are the one overlap and they are resolved HERE: a bare keyword parses
 * to the literal, but `@true` or `!true` is a path, because a prefix means the author is naming
 * something.
 */
export type Path = { kind: 'path'; negate: boolean; global: boolean; segments: string[] };

/**
 * Anything `parseValue` can produce — the grammar's whole output vocabulary, recursive through
 * objects and arrays.
 *
 * **A `string` here is a QUOTED literal, always.** A bare word parses to a `Path`, so the union's
 * `string` member can never be an unresolved name that a consumer has to decide about; that is the
 * property that lets a directive treat a string as text with no further checking.
 *
 * Distinguishing the two object-ish members needs the helpers, not `typeof`: use `isPath` and
 * `isObject`, which test for the ABSENCE of a `kind` rather than for a known list of kinds —
 * spelling it as a list is what let the expressions tier's `{ kind: 'expr' }` node pass as data.
 */
export type Parsed = string | number | boolean | null | Path | ParsedObject | Parsed[];

/**
 * A braced object the author wrote — `{ url: '/cart', method: 'GET' }` — with its values STILL
 * PARSED one level down, which is the entire point: each entry may be a path, so a consumer
 * evaluates entries against context at the moment it uses them instead of receiving strings.
 *
 * **The prototype is null.** The grammar guarantees no getters and no cycles, so `Object.create(null)`
 * costs nothing and closes the inherited-name hole by construction: `__proto__`, `constructor` and
 * `toString` are ordinary keys here, and a consumer walking one cannot reach anything an author did
 * not write. Duplicate keys are a parse failure rather than a last-one-wins silent overwrite.
 */
export type ParsedObject = { [key: string]: Parsed };

/**
 * `fn(a, b, c)` with dependency tracking suspended — core's `untracked`, or `call` where no core was wired. It is what
 * the framework runs SOMEONE ELSE'S code through during a render (a ref; a component's getter read on the parent's
 * behalf), so that code's reads cannot subscribe the render.
 */
/** What a bound event handler is kept on: the renderer's template `@event` slot, and spread's event binding. */
export type HandlerHolder = {
  /** The handler bound: a function, an object with `handleEvent`, or nothing. */
  _handler: unknown;
  /** The element it was bound on: a function handler's `this`. */
  _element: unknown;
};

/**
 * An element written by NAME — a bound property. Typed as both so one variable serves the DOM calls and the indexed
 * write: a cast alias (`const el = element as …`) survives minification as a second variable in every bundle inlining it.
 */
export type PropertyHost = Element & Record<string, unknown>;

export type Untracked = <A, B, C, R>(fn: (a: A, b: B, c: C) => R, a?: A, b?: B, c?: C) => R;

/**
 * **A diagnostic table entry** — keyed by its code in a package's DEVELOPMENT-ONLY table: the sentence, and an optional
 * fix, from the call's arguments. Parameters are named for what they ARE, because `scripts/sync-diagnostics.mjs`
 * publishes each entry with its parameter names as placeholders (`{why}`), so the docs page documents its own
 * interpolation. See `diagnostic` (`diagnostic.ts`).
 */
export type Prose = (...args: string[]) => readonly [string, string?];

/** What a `datetime` says: `at` in epoch milliseconds, read as UTC when it names no offset. */
export type Moment = {
  at: number;
  /** It names an offset (`Z`, `+02:00`), so `at` is an instant. Else it is a date or a time on the wall, in no zone. */
  zoned: boolean;
  /** It has a time of day. Else it is a whole day, which no zone may move. */
  timed: boolean;
};

/** What `servingText` hands back: `pass` writes again (a clock's tick), `release` stops following. */
export type ServedText = {
  pass: () => void;
  release: () => void;
};

/**
 * **Intl options written as attributes**: `date-style="long"` is `dateStyle: 'long'`. Values stay strings, which Intl
 * reads as it would the option (a digit count included).
 */
export type IntlOptions = Record<string, string>;
