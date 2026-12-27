/**
 * The @verajs/directives engine: registry, churn-first activation, per-key context resolution,
 * delegated events, the rejections registry, `settled()`, and the shared base/cloak sheet.
 *
 * The reactive half is core's own: each reflection instance is ONE core's raw hook (internal) whose owner is a
 * plain object — reads through context stores inside the callback subscribe automatically, writes
 * re-run it on core's scheduler (no second timing model), and bumping the owner's `_$g$` is the
 * core-sanctioned kill switch that makes a torn-down instance permanently inert. The engine
 * invents no reactivity.
 *
 * Events are REGISTRY-DECLARATIVE: no per-element listeners, no per-element instances — one root
 * listener per event type, matching by attribute at dispatch time (which is why a swapped-in
 * region's buttons work the instant the HTML lands).
 */
import { createStore as bakedCreateStore, inserts as bakedInserts, untrack as bakedUntrack } from '@verajs/core';
import type { Hook, HookCallback } from '@verajs/core';
import { parseValue, parseLiteral, isPath, isObject, sameValue } from './parse.js';
import type { ValueError } from './parse.js';
import type { Parsed, ParsedObject, Path } from './parse.js';
import type { AnyDirective, BridgeItem, BridgeRegistrar, Ctx, Directive, EngineConnector, EngineSeams, KernelDirective, KernelSeams, ProvidedWrite, Rejection } from './types.js';
import type { Prose } from '@verajs/shared-utils';
/**
 * Referenced ONLY inside `__DEV__` branches, which is what lets the whole module leave the
 * production bundle: once those fold, nothing names `PROSE` and rollup drops the import with it.
 */
import { PROSE } from './diagnostics.js';
import { thrownRefusal } from './thrown.js';
/** The one format every package prints, from shared-utils — production's link never tethers the dev-only table. */
import { diagnostic, misuse } from '@verajs/shared-utils';
import { DEFAULT_PAYLOADS, TYPE } from './payload-defaults.js';
import type { Payload } from './payload-defaults.js';
import { own, ownOfDocument } from './own-reads.js';
import type { Own } from './own-reads.js';

/** What has been printed: once per code in production, per code × directive in development (a warning that ships to production keeps its memory at its site: the shared memory costs +80–145 B gz per bundle, measured 2026-11-12). */
const printedCodes = new Set<string>();

/* ── substrate adoption (design §16b) ─────────────────────────────────────────────────────── */

/**
 * The engine never hard-binds to the copy of core it was bundled with: `wire([directives])` hands it the page's core
 * (`adoptCore`, below), so components and directives share one store registry — in a production bundle too, where the
 * engine inlines its own copy. With no core on the page, the baked copy serves. Resolution is LAZY: the first store or
 * hook the engine creates uses whatever is adopted by then.
 */
type LoaderFn = (name: string, element: Element) => boolean | Promise<unknown> | void;
type Substrate = {
  createStore: typeof bakedCreateStore;
  createHook: (hook: Hook) => HookCallback | undefined;
  /** Its `untrack`, when the substrate provides one — the core whose stores the engine created and whose hooks run. */
  untrack?: typeof bakedUntrack;
  /** The PAGE's insert registry, when adopted — where the `'loader'` chain lives. */
  inserts?: Map<string, unknown[]>;
};
let substrate: Substrate | null = null;
/**
 * **The page's core, handed by `wire([directives])`** — `connect` receives core's registry, which carries its store
 * machinery (`$s`). Without it (a directives bundle used with no core, or packs wired only through `wireDirectives`)
 * the engine runs on the copy it bakes. Replaced the page-global `Symbol.for('vera.core')` stamp (2026-10-09):
 * the side channel 0.2.0 removed by construction. Wire before the markup activates — stores made earlier stay baked.
 */
const core = (): Substrate =>
  (substrate ??= {
    createStore: bakedCreateStore,
    /** The raw hook primitive is core-internal since `effect` (2026-10-22): the baked core hands it over as it hands any page's — `$s`. */
    createHook: (bakedInserts as unknown as { $s: [number, unknown, Substrate['createHook']] }).$s[2],
    untrack: bakedUntrack,
    inserts: bakedInserts as unknown as Map<string, unknown[]>,
  });
/** The `$s` protocol this engine speaks — position 0 of core's hand-off. Another number is another release: declined. */
const SUBSTRATE_PROTOCOL = 1;
const adoptCore = (registry: Map<string, unknown[]>) => {
  const given = (registry as unknown as { $s?: [number, Substrate['createStore'], Substrate['createHook'], Substrate['untrack']] }).$s;
  if (!given) return;
  if (given[0] !== SUBSTRATE_PROTOCOL) {
    /** Every build — a mismatch is a production page's problem — but the prose is development's (Brian, 2026-10-09: code-only). */
    console.warn(diagnostic('directives', 'wire', 'core-protocol', __DEV__ && PROSE['core-protocol']()));
    return;
  }
  substrate = { createStore: given[1], createHook: given[2], untrack: given[3], inserts: registry };
};

/* ── discovery: the 'loader' seam (design §7) ─────────────────────────────────────────────── */

/**
 * An unknown `data-vd-*` name is a QUESTION before it is a refusal: the engine asks the page's
 * `'loader'` chain (autoloader's `directiveLoader`, by convention `{base}/{name}.js`), and a
 * claimed module registers itself through `wireDirectives` — module caching guarantees the same
 * registry, the exact symmetry of an autoloaded component calling `customElements.define`.
 * Elements that asked are QUEUED per name and activated when the claim settles.
 *
 * `asked` holds each unknown name's state: the elements waiting while it is asked about, then `false` for a refusal
 * (declined, failed, or loaded-nothing) or `true` for a name another kernel on the page runs, never reported. So a page of
 * a hundred unknown badges asks once — the same one-attempt-per-page-load posture the autoloader takes with URLs.
 */
const asked = new Map<string, Array<{ el: Element; attr: string }> | boolean>();

const loaderChain = (): LoaderFn[] =>
  ((core().inserts?.get('loader') as LoaderFn[] | undefined) ?? []);

/** Refuses a name nothing provides. The advice depends on whether a loader was there to ask, for every element alike. */
const refuseUnknown = (el: Element, attr: string, suffix: string): void =>
  reject(el, attr, 'unknown-directive', [suffix, loaderChain().length ? 'y' : '']);

/**
 * **Whether another kernel on the page runs this name** (`@verajs/directives/core`, wired with motion, say): each reads
 * `data-vd-*` and knows only its own names, so this engine reported every element the other one was running. Asked of the
 * document, by an event the holder cancels (`core-entry.ts`). Always `false` where there is no document to ask. A yes is
 * noted in `asked`, and a no once nothing is left to ask (`last`).
 *
 * One function and one map, where three and two read better: the whole bundle's module-level names have passed V8's 256th
 * slot, and each one more makes reads in the parser, declared last, a byte longer.
 */
const heldElsewhere = (suffix: string, last?: boolean): boolean => {
  const held = typeof document !== 'undefined' && document.dispatchEvent?.(new CustomEvent('vera-holds', { detail: suffix, cancelable: true })) === false;
  if (held || last) asked.set(suffix, held);
  return held;
};

const discover = (el: Element, attr: string, suffix: string): void => {
  const known = asked.get(suffix);
  if (known === false) refuseUnknown(el, attr, suffix);
  else if (known && known !== true) known.push({ el, attr });
  if (known !== undefined) return;

  /**
   * Before the loaders, or they would fetch a module for a directive that is already running. Where this engine reads the
   * page before the other kernel is wired they still do, and the answer is asked for again before anything is reported.
   */
  if (heldElsewhere(suffix)) return;

  /** First claimer wins; a link that throws declines (a broken loader costs its answer, not the page). */
  let claim: Promise<unknown> | true | null = null;
  let claimer: LoaderFn | null = null;
  for (const fn of loaderChain()) {
    let answer: ReturnType<LoaderFn>;
    try {
      answer = fn(suffix, el);
    } catch {
      continue;
    }
    if (answer === true) claim = true;
    else if (answer && typeof (answer as Promise<unknown>).then === 'function') claim = answer as Promise<unknown>;
    if (claim) {
      if (__DEV__) claimer = fn;
      break;
    }
  }

  /**
   * Nothing claimed it: held until the page has loaded, since the script that wires it may come after this one. If it
   * already had, until the next task, which `settled()` outwaits.
   */
  const declined = !claim;

  const waiting: Array<{ el: Element; attr: string }> = [{ el, attr }];
  asked.set(suffix, waiting);
  Promise.resolve(claim ?? new Promise((resolve) => {
    if (document.readyState === 'complete') setTimeout(resolve, 0);
    else document.defaultView!.addEventListener('load', resolve, { once: true });
  })).then(
    () => {
      const hit = directiveFor(suffix);
      if (!hit) {
        if (!heldElsewhere(suffix, true))
          for (const entry of waiting) {
            if (declined) refuseUnknown(entry.el, entry.attr, suffix);
            else reject(entry.el, entry.attr, 'loader-loaded-nothing', [suffix]);
          }
        return;
      }
      asked.delete(suffix);
      for (const entry of waiting) {
        /**
         * It may have left the page, or the element that was activated, while its module loaded. An active root, the
         * ordinary case, answers in one lookup; only under one that is not does anything climb.
         */
        const home = rootOf.call(entry.el);
        if (!isOnPage.call(entry.el) || !(roots.has(home) || active(entry.el))) continue;
        applyHit(entry.el, entry.attr, hit, home);
      }
    },
    (error) => {
      if (heldElsewhere(suffix, true)) return;
      /**
       * ONE report per failure, here — the asker owns the elements and the registry. The address is asked of the
       * LOADER that claimed (`url`, which @verajs/autoloader's directiveLoader carries), never parsed out of a
       * message, for development's sentence. The rejection itself rides beside the line in every build: from that
       * loader it is `Error(src, { cause })`, so even production's line comes with the address and, as its cause, the
       * import's own error (devtools show the chain).
       */
      /** Development's sentence only — production's line carries the address on the forwarded rejection. */
      let src = '';
      if (__DEV__)
        try {
          src = (claimer as { url?: (name: string) => string } | null)?.url?.(suffix) ?? '';
        } catch {
          /** A loader whose `url` throws still had its import fail: the report goes out without the address. */
        }
      for (const entry of waiting) {
        reject(entry.el, entry.attr, 'loader-failed', [suffix, src], undefined, error);
      }
    }
  );
};

const PREFIX = 'data-vd-';
const CLOAK = 'data-vd-cloak';
/** The one attribute a `<template>` is started for: a list's pattern (the `each` pack). */
const EACH = PREFIX + 'each';
/**
 * **Nothing activates on or under this marker, and no handler under it runs — once the `untrusted` pack is wired**
 * (ruled 2026-09-14 for the kernel, where it is built in). A page puts it around HTML its users wrote, and wires
 * `@verajs/directives/untrusted` beside it. Opt-in (Brian, 2026-12-13): the check climbs to the document for every
 * added node, every attribute record and every delegated handler, which read +2.4–5.9% mount and +2.1–7.8% act on pages
 * of 300 shadow-root toggles; a page that never marks anything pays none of it. Development warns when a marker is
 * seen with nothing wired (`untrusted-not-wired`).
 */
const UNTRUSTED = 'data-vd-untrusted';
/** The `untrusted` pack's climb, handed in through `setRefuse`; `null` until it is wired, and every site tests that first. */
let refused: ((node: Node) => boolean) | null = null;

/**
 * **Tell core this engine is here — development only, and it is the whole missing-import story.**
 *
 * Markup addressed to a module the app never wired is inert and SILENT: `data-vd-on-click` on a
 * page that wired only the renderer does nothing, and the thing that would have complained about it
 * is the thing that is missing. So core watches for `data-vd-` attributes with no claimant, and
 * this is how a wired engine stops that warning firing.
 *
 * Claimed from BOTH doors — `wireDirectives(...)` and core's `wire([directives])` — because either
 * one alone means the markup is going to be handled, and warning at a page that works is far worse
 * than staying quiet at one that does not.
 *
 * `Symbol.for` rather than an import: the two packages share no runtime, so an import would be a
 * second copy rather than a channel. Inside `__DEV__` on both sides, so production carries nothing.
 */
const claim = () => {
  if (!__DEV__) return;
  const key = Symbol.for('vera.claims');
  const g = globalThis as Record<symbol, unknown>;
  ((g[key] as Set<string> | undefined) ?? (g[key] = new Set<string>()) as Set<string>).add(PREFIX);
};

/* ── registry ─────────────────────────────────────────────────────────────────────────────── */

const byName = new Map<string, AnyDirective>();
const families: Array<{ match: (suffix: string) => unknown | null; directive: AnyDirective }> = [];
/** Every exact name the registry knows — the observer's attributeFilter is built from this. */
let knownAttrs: string[] = [];
let attrsDirty = true;

const VALUE_CLASSES = new Set(['literal', 'expression', 'object', 'none']);

/**
 * A CONNECTOR — the same second shape core's `wire` accepts. A pack ships as a standalone
 * additive bundle that imports nothing from the engine at RUNTIME; wiring hands it the seams
 * instead, so the CDN two-bundle case cannot create a second engine (the renderer's additive-entry
 * rule, applied here). The contract itself lives in `types.ts` and is imported as a TYPE, which is
 * erased — one declaration, no runtime edge, no four copies to keep in step.
 */
const register = (d: Directive): void => {
  /** Widened once, here: see `AnyDirective`. Every author-facing path above keeps the union. */
  const held = d as AnyDirective;
  if (__DEV__) {
    if (!d || (typeof d.name !== 'string' && typeof (d.name as { match?: unknown })?.match !== 'function'))
      throw new Error(misuse('wireDirectives', 'wire-directive-name', __DEV__ && PROSE['wire-directive-name']!()));
    if (!VALUE_CLASSES.has(d.value))
      throw new Error(misuse('wireDirectives', 'wire-directive-value', __DEV__ && PROSE['wire-directive-value']!(String(d.value), ...('init' in d ? [String(d.name)] : []))));
  }
  if (typeof d.name === 'string') byName.set(d.name, held);
  else families.push({ match: d.name.match, directive: held });
  attrsDirty = true;
  if (host) offer(held);
};

/**
 * **Prose packs handed this engine (`seams.prose`) — DEVELOPMENT ONLY.** Module state, exactly as `byName` is: one per
 * copy of the engine, so two engines (two bundles, two core copies) never read each other's sentences. Merged, never
 * replaced: the engine's own table wins, then the first registration; the same function registered again (the motion
 * pack registers from both of its connectors) is no conflict.
 */
const registered: Record<string, Prose> = {};
const registerProse = (table: Record<string, Prose>): void => {
  for (const code in table) {
    const held = PROSE[code] ?? registered[code];
    if (held === undefined) registered[code] = table[code]!;
    else if (held !== table[code]) console.warn(diagnostic('directives', 'seams.prose', 'prose-duplicate', PROSE['prose-duplicate']!(code)));
  }
};

/**
 * **The engine layer's registrar: what a bridged pack (`bridge.ts`) hands its item to.** A connector runs with this
 * engine's seams; descriptors register here. The engine's own seams answer `seam('reactivity')` with it, and
 * `reactivity` contributes it to the kernel, so a pack makes the same call whichever host wired it.
 */
const add = (item: BridgeItem): void => {
  if (typeof item === 'function') item(seams());
  else for (const d of (Array.isArray(item) ? item : [item]) as Directive[]) register(d);
};
const registrar: BridgeRegistrar = { push: add };

const seams = (): EngineSeams => {
  const handed: EngineSeams = {
    _$seams$: true,
    seam: (name) => (name === 'reactivity' ? registrar : undefined),
    setParse: (parse) => {
      parseAttr = parse;
    },
    setEvalExpr: (evalExpr) => {
      tierEval = evalExpr;
    },
    directive: register,
    provide,
    reject,
    action: callAction,
    setRefuse: (fn) => {
      refused = fn;
      /** The marker joins the observed attributes, so a marker arriving or leaving reaches `onMutations`. */
      attrsDirty = true;
    },
  };
  /** Development only — production has no prose to register, so the member is absent and costs nothing. */
  if (__DEV__) handed.prose = registerProse;
  return handed;
};

export const wireDirectives = (item: Directive | EngineConnector | Array<Directive | EngineConnector>) => {
  claim();
  for (const d of Array.isArray(item) ? item : [item]) {
    if (typeof d === 'function') {
      d(seams());
      continue;
    }
    register(d);
  }
  /** Once a call, however many names it added, and only when a root is already observed with the narrower filter. */
  if (attrsDirty && roots.size > 0) attributeFilter();
  boot();
};

/**
 * The live vocabulary — what a GUI panel, `llms.txt` and an agent all read instead of a
 * hand-written list.
 *
 * **Families are included**, and were not: `on-*` and `bind-*` live in `families[]` rather than
 * `byName`, so the two most-typed attributes in the whole system were invisible to every consumer
 * of the vocabulary. A family declares a `pattern` (`'on-*'`) because a matcher function cannot be
 * shown to a reader, and `kind` distinguishes the two so a generator can render them differently.
 */
export const describeDirectives = () => [
  ...[...byName.values()].map((d) => ({
    kind: 'name' as const,
    name: d.name as string,
    value: d.value,
    ...(d.docs ?? {}),
  })),
  ...families.map(({ directive }) => ({
    kind: 'family' as const,
    name: (directive.name as Exclude<AnyDirective['name'], string>).pattern ?? '(unnamed family)',
    value: directive.value,
    ...(directive.docs ?? {}),
  })),
];

/**
 * The `$` variables each event base offers — the other half of the vocabulary, and useless to a
 * generator unless it is here beside the directives.
 *
 * A picker that lists `data-vd-on-input` without saying it carries `$value` has told an author the
 * word and withheld the sentence. Sorted, so a generated page or a diff does not churn on Map order.
 */
export const describePayloads = () => [
  /**
   * **The universal row comes first, and it is not decoration.** This listed only bases someone had
   * registered, so `focusin` was absent although it answers `$type` — and a consumer reading the
   * list concluded that base offered nothing. An introspection API is worth exactly what its
   * completeness is worth, so the floor every event shares is IN THE DATA rather than in a sentence
   * a reader has to have found. A base listed below carries these as well as its own.
   */
  { base: '*', vars: ['$type'] },
  ...[...payloads.keys()]
    .map((base) => ({
      base,
      vars: [...Object.keys(payloads.get(base) ?? {}), 'type'].map((one) => `$${one}`),
    }))
    .sort((a, b) => (a.base < b.base ? -1 : 1)),
];

/* ── rejections ───────────────────────────────────────────────────────────────────────────── */

const allRejections: Rejection[] = [];
const byElement = new WeakMap<Element, Rejection[]>();

/**
 * Record a refusal.
 *
 * **The fourth argument decides where the prose comes from, and that is the whole design.** An
 * ARRAY (or nothing) asks `diagnostics.ts` for the sentence this code always carries, filling in
 * the array as its arguments; a STRING is used verbatim, which is how a third-party directive
 * writes its own words for a code this package has never heard of.
 *
 * Prod kept the DATA (code, element, directive) and dropped the prose even before — but the fold
 * lived HERE, inside the function, so every caller still constructed its string and shipped it to
 * be discarded. Moving the words into a table that only `__DEV__` reads is what finally makes the
 * intent true: 1,030 B gzipped that no production page has any use for.
 */
export const reject = (
  element: Element | null,
  directive: string,
  code: string,
  messageOrArgs?: string | readonly unknown[],
  fix?: string,
  /**
   * What was THROWN, when a refusal is caused by an exception — forwarded beside the line (on the '%s' path, so the
   * line is never read as a format) so one report carries the error and its stack. Console only, never on the record:
   * a registry holding error objects would hold their stacks and whatever their closures reach for the page's life.
   */
  cause?: unknown
) => {
  /** The forwarded error, or nothing — so a refusal with no cause prints exactly its line. */
  const tail = cause === undefined ? [] : [cause];
  let message = '';
  if (__DEV__) {
    if (typeof messageOrArgs === 'string') message = messageOrArgs;
    else {
      const [text, suggested] = (PROSE[code] ?? registered[code])?.(...((messageOrArgs ?? []) as string[])) ?? [`(${code})`];
      message = text;
      fix ??= suggested;
    }
  }
  const entry: Rejection = { element, directive, code, message, fix: __DEV__ ? fix : undefined };
  allRejections.push(entry);
  if (element) {
    let list = byElement.get(element);
    if (!list) byElement.set(element, (list = []));
    list.push(entry);
  }
  if (__DEV__) {
    /**
     * Once per (code × directive) — the registry keeps every instance, the console keeps signal. A PAGE problem (no
     * element) also keys on its arguments (Brian, 2026-10-09): each is a distinct fact — a second vocabulary key
     * replaced is a second mistake, which went unseen — and with no element there are no repeats to flood with.
     * Production stays once per code: its line carries no arguments, so a repeat would say nothing new.
     */
    const key = element ? `${code}:${directive}` : `${code}:${directive}:${String(messageOrArgs)}`;
    if (!printedCodes.has(key)) {
      printedCodes.add(key);
      console.warn('%s', diagnostic('directives', directive, code, [message, fix]), ...tail);
    }
  } else {
    /**
     * **Production says something too — the code and where it is explained.**
     *
     * The prose is gone here and should be: it is bytes on every page for text an end user cannot
     * act on. But saying NOTHING is a different mistake, and this package was making it 140 times
     * over — a refusal was recorded in a registry nobody reads and the console stayed empty, so a
     * production-only failure was undebuggable by the one person who could fix it.
     *
     * The code survives the fold because tooling matches on it, so the whole line costs the URL and
     * a template: `[vera] directives: data-vd-show — https://verajs.dev/e/undeclared-write`.
     *
     * Once per CODE rather than per code×directive as development does — a list of two hundred rows
     * making the same mistake is one line either way, and in production the extra grain buys a
     * reader nothing they can act on differently.
     */
    if (!printedCodes.has(code)) {
      printedCodes.add(code);
      console.warn('%s', diagnostic('directives', directive, code), ...tail);
    }
  }
};

export const rejections = (element?: Element): readonly Rejection[] =>
  element ? (byElement.get(element) ?? []) : allRejections;

/* ── context ──────────────────────────────────────────────────────────────────────────────── */

/**
 * Subtree state carriers: the element that declared `data-vd-state` → its store, and the object the store wraps. A
 * write asks the plain object which carrier owns a key (`writeOwner`): asked of the store, `key in store` is a tracked
 * read, so a write made inside a hook (a `watch` setting `page`) subscribed that hook to the key it wrote, and every
 * outside change to it re-ran the hook once for nothing. A read still asks the store, so it follows a key a nearer carrier
 * gains later.
 *
 * A carrier a pack gave (`provide`) also holds what writes the pack's own keys, and whether `data-vd-state` on the same
 * element has added keys to it.
 */
type Carrier = [store: Record<string, unknown>, raw: Record<string, unknown>, write?: ProvidedWrite, seeded?: boolean];
const carriers = new WeakMap<Element, Carrier>();
/** The page-global store and the object it wraps, as `carriers` holds a pair; lazily created — `@key` addresses it. */
let pageStore: readonly [store: Record<string, unknown>, raw: Record<string, unknown>] | null = null;
/** The `location` the server's page store was created under — see below. */
let pageEpoch: unknown;
/**
 * **On a server the page store is per-REQUEST, and a module-level one is not.**
 *
 * `pageStore` lives for the life of the module, which in a browser is the life of the page — right.
 * On a server it is the life of the process, and `@key` then carries one request's data into the
 * next: a page reading `@route.path` with no `route` directive of its own would render the
 * PREVIOUS visitor's path. `@verajs/ssr` installs a fresh `location` object per render
 * (`applyLocation`) and serializes renders, so that object's identity is the request boundary the
 * engine can see without importing anything from the server.
 *
 * Residual, stated rather than hidden: a render given no `location` shares the ambient one, so two
 * such renders share a page store. That is the pre-existing behavior and it is the case where
 * there is no request to leak between.
 */
const page = (): readonly [store: Record<string, unknown>, raw: Record<string, unknown>] => {
  const epoch = onServer() ? (globalThis as { location?: unknown }).location : undefined;
  if (pageStore === null || pageEpoch !== epoch) {
    pageEpoch = epoch;
    const raw: Record<string, unknown> = Object.create(null);
    pageStore = [onServer() ? raw : core().createStore(raw), raw];
  }
  return pageStore;
};

/** Called on the node, never asked of it: a form's field can stand in for any of them (`own-reads.ts`). */
const [parentOf, nodeOver, rootOf, typeOf, isOnPage, firstOf, nextOf, has, hasAny, attributesOf, valueOf, contains, drop] = own(
  'parentElement parentNode getRootNode nodeType isConnected firstElementChild nextElementSibling hasAttribute hasAttributes attributes getAttribute contains removeAttribute',
) as [Own<Element | null>, Own<Node | null>, Own<Node>, Own<number>, Own<boolean>, Own<Element | null>, Own<Element | null>, Own<boolean>, Own<boolean>, Own<NamedNodeMap>, Own<string | null>, (this: Node, given: Node) => boolean, Own<void>];
const [topOf] = ownOfDocument('documentElement') as [Own<Element>];

/**
 * PER-KEY OWNER RESOLUTION (design §4): a read of `open` walks to the nearest carrier that OWNS
 * `open`. The flat-tree walk crosses shadow boundaries host-ward, like composed events.
 */
const flatParent = (el: Element): Element | null => {
  const p = parentOf.call(el);
  if (p) return p;
  const root = rootOf.call(el);
  /** Decided by the type, never by `host` being there: a document gives a form of that name. */
  return typeOf.call(root) === 11 ? ((root as ShadowRoot).host ?? null) : null;
};

const ownerOf = (el: Element, key: string): Record<string, unknown> | null => {
  for (let n: Element | null = el; n !== null; n = flatParent(n)) {
    const carrier = carriers.get(n);
    if (carrier && key in carrier[0]) return carrier[0];
  }
  return null;
};

/** What `writeOwner` answers for a key with a dot that no state holds as a whole: `writePath` writes it. */
const THROUGH_PATH: Carrier = [{}, {}];

/**
 * The carrier a write lands in, asked of the plain objects: untracked by construction (see `carriers`). The dot is
 * looked for only once no state holds the key, so a plain write never pays for it.
 */
const writeOwner = (el: Element, key: string): Carrier | null => {
  let nearest: Carrier | null = null;
  for (let n: Element | null = el; n !== null; n = flatParent(n)) {
    const carrier = carriers.get(n);
    if (carrier === undefined) continue;
    if (key in carrier[1]) return carrier;
    nearest ??= carrier;
  }
  return key.indexOf('.') > 0 ? THROUGH_PATH : nearest;
};

const nearestCarrier = (el: Element): Record<string, unknown> | null => {
  for (let n: Element | null = el; n !== null; n = flatParent(n)) {
    const carrier = carriers.get(n);
    if (carrier) return carrier[0];
  }
  return null;
};

const readPath = (el: Element, path: Path): unknown => {
  const [head, ...rest] = path.segments;
  let value: unknown;
  if (path.global) {
    value = page()[0][head];
  } else {
    const owner = ownerOf(el, head);
    if (!owner) {
      if (__DEV__) reject(el, 'context', 'unknown-key', [head]);
      value = undefined;
    } else value = owner[head];
  }
  /** Dotted tails walk OWN properties only — the same rule as everywhere else in vera. */
  for (const seg of rest) {
    if (value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, seg))
      value = (value as Record<string, unknown>)[seg];
    else value = undefined;
  }
  return path.negate ? !value : value;
};

/** Whether anything started on the element or in it. */
const live = (el: Element): boolean => {
  if (instances.get(el)?.size) return true;
  for (let child = firstOf.call(el); child; child = nextOf.call(child)) if (live(child)) return true;
  return false;
};

/**
 * The `provide` seam (`EngineSeams`): keys an element's subtree reads as it reads `data-vd-state`, given and changed by a
 * pack. `false` where the element is on the page and already started without them: what looked a key up before it was
 * there is not told of it, so the caller puts a new element in its place.
 */
const provide = (el: Element, values: Readonly<Record<string, unknown>>, write: ProvidedWrite): boolean => {
  const held = carriers.get(el);
  if (held !== undefined) {
    held[2] = write;
    for (const key of Object.keys(values)) held[0][key] = values[key];
    return true;
  }
  if (el.isConnected && live(el)) return false;
  const raw: Record<string, unknown> = Object.assign(Object.create(null), values);
  carriers.set(el, [onServer() ? raw : core().createStore(raw), raw, write]);
  return true;
};

/** `from` with `value` at `path`: a copy of each object and list on the way, `from` itself where nothing differs, or `REFUSED`. */
const withPath = (from: unknown, path: readonly string[], at: number, value: unknown): unknown => {
  if (at === path.length) return value;
  const name = path[at]!;
  const list = Array.isArray(from);
  /** A `Date`, a `Map` or a class's instance is no longer one once its fields are copied. */
  const proto = from !== null && typeof from === 'object' && !list ? Object.getPrototypeOf(from) : undefined;
  if (!list && (proto === undefined || (proto !== null && Object.getPrototypeOf(proto) !== null))) return REFUSED;
  const own = Object.hasOwn(from as object, name);
  /** An object takes a last name it doesn't hold yet, as `{ key: value }` does; a list takes a place it has. */
  if (name === '__proto__' || (list && (!own || name === 'length'))) return REFUSED;
  const old = own ? (from as Record<string, unknown>)[name] : undefined;
  const next = withPath(old, path, at + 1, value);
  if (next === REFUSED || (own && sameValue(next, old))) return next === REFUSED ? REFUSED : from;
  const copy = (list ? [...(from as unknown[])] : { ...(from as object) }) as Record<string, unknown>;
  copy[name] = next;
  return copy;
};

/**
 * **`{ cart.total: 0 }` writes the root key, holding a copy with the new value at that path.** Never in place: a reader of
 * `cart`, `watch` and `persist` compare the object they had with the one there now, and a value the object did not
 * hold before would wake nobody. The objects beside the path are the same ones. Untracked: a write inside a hook must
 * not subscribe it to what it copies.
 */
const writePath = (el: Element, key: string, value: unknown): void => {
  const [head, ...path] = key.split('.') as [string, ...string[]];
  const global = head.startsWith('@');
  const held = (global ? page() : writeOwner(el, head))?.[1];
  const from = held?.[global ? head.slice(1) : head];
  const next = (core().untrack ?? bakedUntrack)(() => withPath(from, path, 0, value));
  if (next === REFUSED) reject(el, 'context', 'key-not-writable', [key]);
  else if (next !== from) writeKey(el, head, next);
};

const writeKey = (el: Element, key: string, value: unknown) => {
  if (key.startsWith('@')) {
    if (key.indexOf('.') > 0) return writePath(el, key, value);
    const global = page();
    if (onServer() && !sameValue(global[1][key.slice(1)], value)) serverWrites++;
    global[0][key.slice(1)] = value;
    return;
  }
  /** A call, never pasted in: this is its one caller, on every write (`tests/minifier-iife-sites.test.mjs`). */
  const carrier = /*@__NOINLINE__*/ writeOwner(el, key);
  if (!carrier) {
    reject(el, 'context', 'no-carrier', [key]);
    return;
  }
  if (carrier === THROUGH_PATH) return writePath(el, key, value);
  const owner = carrier[0];
  const raw = carrier[1];
  /** Untracked: the pack reads its list to write it, and the hook this may run in did not ask for that. */
  const write = carrier[2];
  if (write !== undefined && (core().untrack ?? bakedUntrack)(() => write(key, value))) return;
  if (__DEV__ && !(key in raw))
    reject(el, 'context', 'undeclared-write', [key]);
  if (onServer() && !sameValue(raw[key], value)) serverWrites++;
  owner[key] = value;
};

/** Writes made during the current server pass that actually changed a value. */
let serverWrites = 0;

/** The attribute-value parser — the expressions tier replaces it with the superset grammar. */
let parseAttr: (source: string) => Parsed = parseValue;
/** The tier's evaluator for `{ kind: 'expr' }` nodes; null until the tier is wired. */
let tierEval: ((node: unknown, read: (segments: string[], global: boolean) => unknown, el: Element) => unknown) | null = null;

/**
 * Read for the tier: head resolves by owner, tails walk own properties — one rule, both tiers.
 * The OVERLAY serves exactly one caller: `state` initials evaluate in declaration order against
 * ancestors PLUS the keys already built, before any carrier exists (design §20.6).
 */
const readSegments = (el: Element, overlay?: Record<string, unknown>) => (segments: string[], global: boolean): unknown => {
  /**
   * **A `$` name never falls through to state**, and that is about the diagnostic rather than the
   * value. Both answers are `undefined`, but the state lookup ALSO reports *"no ancestor state
   * declares `$vaule`"* — so one typo produced two refusals, the second of them nonsense, since a
   * trigger variable could not be in a `data-vd-state` however correct it was. The handler path
   * has already said the useful thing.
   */
  if (!global && segments[0]!.startsWith('$')) return payloadValue(segments[0]!.slice(1), segments.length - 1);
  if (!global && overlay && Object.prototype.hasOwnProperty.call(overlay, segments[0])) {
    let v: unknown = overlay[segments[0]];
    for (const seg of segments.slice(1)) {
      if (v !== null && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, seg)) v = (v as Record<string, unknown>)[seg];
      else return undefined;
    }
    return v;
  }
  return readPath(el, { kind: 'path', negate: false, global, segments });
};

/** Evaluate a parsed value against an element's context (overlay: see `readSegments`). */
const evaluate = (el: Element, v: Parsed, overlay?: Record<string, unknown>): unknown => {
  if (isPath(v)) {
    if (overlay && !v.global && Object.prototype.hasOwnProperty.call(overlay, v.segments[0])) {
      const got = readSegments(el, overlay)(v.segments, false);
      return v.negate ? !got : got;
    }
    return readPath(el, v);
  }
  if (v !== null && typeof v === 'object' && (v as { kind?: string }).kind === 'expr')
    return tierEval ? tierEval(v, readSegments(el, overlay), el) : undefined;
  return v;
};

/**
 * Deep evaluation, for WRITES alone (decided 2026-09-11): state must hold DATA. An assignment's
 * NESTED object literal — `{ out: { say: draft } }` — used to reach the store with its leaves
 * still parsed, so `out.say` was a path node and every consumer of such state (the stream
 * pack's send pump, a `data-vd-text="out.say"`) either misrendered or grew its own walk.
 * Attribute-value laziness is untouched — this runs only where an attribute's value becomes a
 * store's value.
 *
 * The dispatch is on the PARSED node, never the evaluated result, and that is load-bearing: a
 * plain object or an array IS the attribute's literal (paths and expressions carry `kind`; an
 * author's own key of that name is told by the null prototype both parsers build with), while an object a path evaluates to is someone's live state — walking that would
 * subscribe this hook to every key it touches and write back a clone with a different identity.
 *
 * `state`'s initials are writes too, with the keys built so far as the overlay (`readSegments`). What it builds is new
 * each time: the parsed node is shared by every element with the same attribute text.
 */
const evaluateDeep = (el: Element, v: Parsed, overlay?: Record<string, unknown>): unknown => {
  if (Array.isArray(v)) return v.map((entry) => evaluateDeep(el, entry as Parsed, overlay));
  if (v !== null && typeof v === 'object' && ((v as { kind?: string }).kind === undefined || Object.getPrototypeOf(v) === null)) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(v)) out[key] = evaluateDeep(el, entry as Parsed, overlay);
    return out;
  }
  return evaluate(el, v, overlay);
};

/** Run an assignments object: `{ key: value, ... }` — every write goes through the store. */
const runAssignments = (el: Element, obj: ParsedObject) => {
  for (const key of Object.keys(obj)) writeKey(el, key, evaluateDeep(el, obj[key]));
};

/**
 * **An EVENT's assignments run UNTRACKED** — the delegated `dispatch` and `runAttrAssignments` (direct `on-*`, `init`),
 * never `runAssignments` itself (2026-10-09). An effect that fires an event synchronously (`el.click()`) runs the
 * handler inside itself, and the handler's reads subscribed that effect: a self-feeding loop when it reads what it
 * writes. NOT `runAssignments`: `watch` runs its assignments from its own hook, and counts its cascade by the writes in
 * progress when it fires (interactions.ts). Deliberate duplicate of
 * the renderer's `dispatch` (renderer.ts, spread.ts), which explains why.
 */
const runEvent = (el: Element, obj: ParsedObject) => (core().untrack ?? bakedUntrack)(() => runAssignments(el, obj));

/* ── actions: the named escape hatch (design §17.4) ───────────────────────────────────────── */

/**
 * **The one place authored JavaScript enters — by NAME, never inline.**
 *
 * The value grammar is bounded on purpose: arithmetic, comparisons, a fixed set of pure functions,
 * no `eval` and no `Function`. That is what lets a reader look at markup and know what it can do.
 * The cost is the last one percent — call your API client, format with `Intl`, run a calculation
 * the tier cannot express — and without a door for it the answer is "write a component", which
 * throws away the whole vocabulary for one line of logic.
 *
 * ```js
 * wireActions({ checkout: (ctx) => api.checkout(ctx.get('cart')) });
 * ```
 * ```html
 * <button data-vd-on-click="{ status: checkout() }">Buy</button>
 * ```
 *
 * Three properties make this an escape hatch rather than a hole. The attribute names a function, it
 * never contains one. Every action a page can reach is in one registry, so "what JavaScript can
 * this page run" has an answer a tool can print. And an action receives a `Ctx` rather than free
 * rein, so its reads and writes go through the same door directives use and land in the same store.
 *
 * **They run only while a handler is firing**, which is the rule that keeps them from being the
 * hole. `data-vd-text="checkout()"` would otherwise charge a card on every re-render — a reflection
 * runs whenever its inputs change, and an author reaching for an action is thinking about an event.
 * The same gate the `$` variables use, for the same reason.
 */
const actions = new Map<string, (ctx: Ctx, event: Event | null, ...args: unknown[]) => unknown>();

/**
 * Register named actions. Later registrations replace earlier ones under the same name, so a page
 * may sharpen one a pack shipped.
 */
export const wireActions = (
  map: Record<string, (ctx: Ctx, event: Event | null, ...args: unknown[]) => unknown>
): void => {
  for (const [name, fn] of Object.entries(map)) actions.set(name, fn);
};

/** The registered action names — beside `describeDirectives()`, and the point of a registry. */
export const describeActions = (): string[] => [...actions.keys()].sort();

const callAction = (name: string, args: readonly unknown[], element: Element | null): unknown => {
  const fn = actions.get(name);
  if (!fn) {
    const known = __DEV__ ? [...actions.keys()] : [];
    throw refusal('unknown-action', [name, known.join(', ')]);
  }
  /** A reflection has no event; running an action there is the mistake described above. */
  if (!firing) throw refusal('action-outside-handler', [name]);
  if (!element) throw refusal('action-no-element', [name]);
  return fn(ctxFor(element, 'action', undefined), firing, ...args);
};

/* ── event payloads: the `$` namespace (design §20.1) ─────────────────────────────────────── */

/**
 * **What a handler can read about the event that ran it.**
 *
 * `data-vd-on-input="{ q: $value }"` was impossible before this: a handler could only write
 * constants and re-read state, so the commonest interaction there is — type into a box, filter a
 * list — needed `data-vd-sync` and a state key whether or not the page wanted one.
 *
 * **It cannot be "just read the event", and that is the design.** Native event properties live on
 * PROTOTYPES, so the own-property walk every path resolution here does would read nothing from a
 * real event — and reaching through the prototype chain would hand attribute text the entire DOM
 * API, which is precisely the surface this grammar exists not to have. A base declares GETTERS
 * returning primitives, `$` resolves against those and nothing else, and an unknown name refuses.
 *
 * **A map of NAME → getter, not a name list beside a reader returning all of them.** The first
 * version had `{ vars, read }`, which let the two disagree — a name declared and never read, or
 * read and never declared — and repeated `type` nine times, once per mouse base. Here a base IS
 * its vocabulary, `describePayloads()` reads the keys, and one shared object serves every base
 * that behaves alike.
 */
export type { Payload } from './payload-defaults.js';

const payloads = new Map<string, Payload>();

/**
 * Register payload getters for event bases — the same door packs and pages use. Merged per base
 * rather than replaced, so a page can add one name without restating the rest.
 */
export const wirePayloads = (map: Record<string, Payload>): void => {
  for (const [base, payload] of Object.entries(map)) {
    payloads.set(base, { ...payloads.get(base), ...payload });
  }
};

/**
 * The engine ships these; `payload-defaults.ts` holds them so the docs generator can read the same
 * declaration the runtime registers, rather than a hand-typed copy of it that drifts.
 */
for (const [base, payload] of Object.entries(DEFAULT_PAYLOADS)) payloads.set(base, payload);

/**
 * The event being dispatched, for the `$` resolution below.
 *
 * A module-level current-trigger rather than an overlay threaded through `evaluate`,
 * `runAssignments` and every caller: dispatch is synchronous and one at a time, the value is
 * genuinely ambient to the run, and the alternative allocated a payload object on EVERY event
 * whether or not the handler named one variable. Saved and restored rather than cleared, so a
 * handler dispatching an event of its own does not blank the outer trigger.
 */
let firing: Event | null = null;

/** The names in scope for an event, `$`-less — the did-you-mean and the refusal both read it. */
const offers = (event: Event | null): string[] =>
  event ? [...Object.keys(payloads.get(event.type) ?? {}), 'type'] : [];

/**
 * Resolve one `$name`, or THROW.
 *
 * **The throw is what makes the refusal free.** An unknown name must skip the whole handler —
 * writing `undefined` under the author's key is the half-applied state this engine refuses
 * everywhere else, and `{ q: $vlaue }` would read on screen as a filter matching everything.
 * Detecting that by WALKING every parsed value cost 235 B and had to run in production too, or the
 * two builds would disagree about what a page does. Throwing reuses the try/catch dispatch already
 * has: identical behavior in both builds, and only the sentence is development-only.
 *
 * It also carries out of an EXPRESSION, which a walk had to handle as its own case — a throw leaves
 * `$q / 2` exactly as it leaves a bare `$q`, instead of quietly yielding NaN.
 */
const payloadValue = (name: string, tail: number): unknown => {
  const event = firing;
  /**
   * **A dotted `$` path is refused, not walked.** `$value.length` silently answered `"abcd"` — the
   * tail was dropped and the whole primitive returned, which is a wrong value that looks like a
   * right one, the failure this grammar exists to make impossible. Supporting it is not the fix
   * either: property access on a primitive is the prototype surface the extractor design closed on
   * purpose, and `.length` today is `.constructor` tomorrow.
   */
  if (tail > 0) throw refusal('payload-not-walkable', [`$${name}`]);
  /** No trigger at all — a reflection, an initial, a server pass. Its own refusal, because
   *  "$value is not something this event carries" is nonsense when there is no event. */
  if (!event) throw refusal('payload-outside-handler', [`$${name}`]);
  const getter = payloads.get(event.type)?.[name] ?? TYPE[name];
  if (!getter) {
    /**
     * The ARGUMENTS are development-only, not just the sentence they fill: `reject` keeps no
     * message in production, so computing the offered list and the did-you-mean there is work for
     * a string nothing reads — the difference between this refusal costing a code and costing the
     * vocabulary of every base beside it.
     */
    const list = __DEV__ ? offers(event) : [];
    const near = __DEV__
      ? list.find((one) => one[0] === name[0] && Math.abs(one.length - name.length) <= 2)
        ?? list.find((one) => one.includes(name) || name.includes(one))
      : undefined;
    throw refusal('unknown-payload-var',
      [`$${name}`, list.map((one) => `$${one}`).join(', '), near ? `$${near}` : '']);
  }
  const value = getter(event);
  /**
   * **Primitives only** is the charter (design §20.1) and nothing enforced it. A getter returning
   * an object hands attribute text a walkable graph — precisely what extractors exist to prevent —
   * and it would be a third-party getter, so the engine cannot assume good behavior. Checked in
   * development, where the author of that getter is standing.
   */
  if (__DEV__ && value !== null && typeof value === 'object') {
    reject(null, 'payload', 'payload-not-primitive', [`$${name}`, firing?.type ?? '']);
    return undefined;
  }
  return value;
};

/**
 * Record a thrown error as a refusal, keeping its OWN code when it brought one.
 *
 * Everything used to land as `directive-threw` with the message in place of an explanation, which
 * turned `$value` outside a handler into `directive-threw: value` — a code that says a directive
 * misbehaved about a page that made an ordinary authoring mistake, and a message that is a bare
 * word. A refusal that names itself keeps its name however far it is thrown.
 */
const rejectThrown = (el: Element, attr: string, error: unknown): void =>
  reject(el, attr, ...thrownRefusal(error));

/** A refusal that travels as a throw — see `payloadValue`. */
const refusal = (code: string, args: string[]): Error => {
  const error = new Error(code) as Error & { code: string; refused: string[] };
  error.code = code;
  error.refused = args;
  return error;
};

/** One view per element, so `stateOf(el) === stateOf(el)` and a reference can be kept. */
const views = new WeakMap<Element, Record<string, unknown>>();

/**
 * **What this element can SEE — resolved per key, exactly as its directives resolve.**
 *
 * It used to return the nearest carrier, which is a different question and quietly a wrong one.
 * Context resolves PER KEY (design §4): a `<li>` inside `data-vd-state="{ q: '' }"` inside
 * `data-vd-state="{ user: … }"` reads both, and every directive on it does. `stateOf` handed back
 * only the inner store, so `stateOf(li).user` was `undefined` while `data-vd-text="user.name"` on
 * the same element rendered the name — the introspection door disagreeing with the engine it exists
 * to introspect, silently, in the direction of "there is nothing there".
 *
 * A merged snapshot would fix reading and break writing, which is half of what this is for. So the
 * view is live: a read resolves the owner chain, and a write goes through the SAME path a directive
 * takes — landing on the key's owner rather than the nearest carrier, and picking up the
 * undeclared-key and dotted-key refusals with it.
 */
export const stateOf = (el: Element): Record<string, unknown> | null => {
  if (/*@__NOINLINE__*/ nearestCarrier(el) === null) return null;
  const cached = views.get(el);
  if (cached) return cached;
  const view = new Proxy({} as Record<string, unknown>, {
    get: (_t, key) => (typeof key === 'string' ? readKey(el, key) : undefined),
    set: (_t, key, value) => {
      if (typeof key === 'string') writeKey(el, key, value);
      return true;
    },
    has: (_t, key) => typeof key === 'string' && ownerOf(el, key) !== null,
    /** The union of every key in scope, nearest first — so `Object.keys` and spread see what a
     *  directive on this element sees, not what one store happens to hold. */
    ownKeys: () => {
      const keys = new Set<string>();
      for (let n: Element | null = el; n !== null; n = flatParent(n))
        for (const key of Object.keys(carriers.get(n)?.[0] ?? {})) keys.add(key);
      return [...keys];
    },
    getOwnPropertyDescriptor: (_t, key) =>
      typeof key === 'string' && ownerOf(el, key) !== null
        ? { configurable: true, enumerable: true, value: readKey(el, key) }
        : undefined,
  });
  views.set(el, view);
  return view;
};

/** A bare key read through the owner chain — `stateOf`'s reads and `Ctx.get` ask the same way. */
const readKey = (el: Element, key: string): unknown =>
  readPath(el, {
    kind: 'path',
    negate: false,
    global: key.startsWith('@'),
    segments: (key.startsWith('@') ? key.slice(1) : key).split('.'),
  });

/** For the pack's SPECIAL event members: parse an attribute's object and run it as assignments. */
const runAttrAssignments = (el: Element, attr: string): void => {
  const raw = valueOf.call(el, attr);
  if (raw === null) return;
  try {
    const parsed = parseAttr(raw);
    if (isObject(parsed)) runEvent(el, parsed);
    else reject(el, attr, 'handler-not-object');
  } catch (error) {
    /** The handler's own throw, or a parse failure with the text it choked on. */
    reject(el, attr, ...thrownRefusal(error, raw));
  }
};

/* ── instances (the reactive half) ────────────────────────────────────────────────────────── */

type Instance = {
  _directive: AnyDirective;
  _attr: string;
  /** Bumping `_$g$` makes the raw hook permanently inert — core's own stale-guard as teardown. */
  _owner: { _$g$?: number };
  _teardown?: () => void;
  _cleanup?: () => void;
  /** The root the instance was set up under (`getRootNode()`): a move to another root restarts it (`rehome`). */
  _home: Node;
  /** The attribute value the instance was set up from, and the value its last apply left there. They differ when the
   *  directive wrote its own attribute back (the css directive writes its hash): that write is not a new value. */
  _raw: string | null;
  _seen: string | null;
};

const instances = new WeakMap<Element, Map<string, Instance>>();
/** Directive-apply hooks run after computeds (10), in the layout-effect band. */
const APPLY_PRIORITY = 30;

const ctxFor = (el: Element, attr: string, selection: unknown): Ctx => ({
  get: (key) => readPath(el, { kind: 'path', negate: false, global: key.startsWith('@'), segments: (key.startsWith('@') ? key.slice(1) : key).split('.') }),
  set: (key, value) => writeKey(el, key, value),
  run: (obj) => runAssignments(el, obj as ParsedObject),
  /** Left to the minifier (one caller since its export went): forcing a call here read ~10% slower on Firefox's root
   *  n100 than the inlined form, 2026-12-05; inlined, it adds one function site in the engine and standalone bundles. */
  runAttr: (name) => runAttrAssignments(el, name),
  eval: (v) => evaluate(el, v as Parsed),
  selection,
  reject: (code, messageOrArgs, fix) => reject(el, attr, code, messageOrArgs, fix),
});

/**
 * The value a directive sees, parsed by its declared class. Factored out of activation because
 * the SERVER path evaluates the same attributes, and two copies of this decision is exactly the
 * "two implementations of truth" §9 refuses. `REFUSED` is the parse failure — already recorded.
 */
const REFUSED = Symbol('refused');

const parseFor = (el: Element, attr: string, directive: AnyDirective, raw = valueOf.call(el, attr)): Parsed | typeof REFUSED => {
  if (directive.value === 'literal') {
    /**
     * LITERAL means literal, in BOTH tiers: it never goes through `parseAttr` at all, so a bare
     * word is a string and no tier can turn it into something that resolves — `sync="draft"`
     * names the key "draft", it does not read it. (Found when the expressions tier compiled the
     * key to a thunk and persist restored under the key's VALUE.)
     */
    return parseLiteral(raw ?? '');
  }
  if (directive.value === 'none') return null;
  try {
    return parseAttr(raw ?? '');
  } catch (error) {
    const ve = error as ValueError;
    reject(el, attr, ve.code ?? 'value-bad', [raw, ve.message]);
    return REFUSED;
  }
};

const activateDirective = (el: Element, attr: string, directive: AnyDirective, selection: unknown, home: Node = rootOf.call(el)) => {
  const map = instances.get(el) ?? new Map<string, Instance>();
  instances.set(el, map);
  /**
   * Already live: attribute changes come through deactivate first, so this is a re-add. Set up under another root, it
   * moved here and this record came first: its subtree goes before anything starts (`rehome`). A re-add in its own
   * tree pays this one compare, on the map read it already made.
   */
  const live = map.get(attr);
  if (live !== undefined) {
    if (live._home === home) return;
    /** Tears down every instance on the subtree set up elsewhere, this one included, and sets nothing up: this
     *  attribute falls through to its one setup below, and the element's other attributes find nothing live. */
    rehome(el, home);
  }
  const raw = valueOf.call(el, attr);
  const parsed = parseFor(el, attr, directive, raw);
  if (parsed === REFUSED) return;
  const instance: Instance = { _directive: directive, _attr: attr, _owner: {}, _home: home, _raw: raw, _seen: null };
  map.set(attr, instance);
  const ctx = ctxFor(el, attr, selection);
  try {
    /** An apply returned from setup closes over setup's locals — per-instance state is ordinary
     *  closure variables (design §19.1), captured HERE so the shared descriptor is never touched. */
    let apply = directive.apply;
    if (directive.setup) {
      const out = directive.setup(el, ctx);
      if (typeof out === 'function') instance._teardown = out;
      else if (out && typeof out === 'object') {
        instance._teardown = out.teardown;
        if (out.apply) apply = out.apply;
      }
    }
    if (apply) {
      const run = core().createHook({
        element: instance._owner as unknown as HTMLElement,
        priority: APPLY_PRIORITY,
        callback: () => {
          try {
            instance._cleanup?.();
            const out = apply(el, directive.value === 'none' ? undefined : evaluate(el, parsed), ctx);
            instance._cleanup = typeof out === 'function' ? out : undefined;
            instance._seen = valueOf.call(el, attr);
          } catch (error) {
            /** QUARANTINE: this instance only — sibling directives on the element keep working. */
            rejectThrown(el, attr, error);
            deactivateDirective(el, attr);
          }
        },
      });
      run?.(undefined, true);
    }
  } catch (error) {
    rejectThrown(el, attr, error);
    deactivateDirective(el, attr);
  }
};

const deactivateDirective = (el: Element, attr: string) => {
  const map = instances.get(el);
  const instance = map?.get(attr);
  if (instance !== undefined) deactivateInstance(el, attr, map!, instance);
};

/** The teardown itself, for a caller that already holds the element's map and the instance. */
const deactivateInstance = (el: Element, attr: string, map: Map<string, Instance>, instance: Instance) => {
  map.delete(attr);
  instance._owner._$g$ = (instance._owner._$g$ ?? 0) + 1; // the kill switch
  try {
    instance._cleanup?.();
    instance._teardown?.();
  } catch (error) {
    reject(el, attr, 'teardown-threw', [String((error as Error)?.message ?? error)]);
  }
};

/* ── the built-in `state` carrier (priority 10, before anything reads it) ─────────────────── */

/** A carrier a pack gave, to which `data-vd-state` on the same element has yet to add its keys. */
const unseeded = (carrier: Carrier): boolean => carrier[2] !== undefined && carrier[3] !== true;

const stateDirective: AnyDirective = {
  name: 'state',
  value: 'object',
  priority: 10,
  docs: { summary: 'Declares a state store for this subtree.', example: 'data-vd-state="{ open: false }"' },
  setup(el, ctx) {
    const raw = valueOf.call(el, PREFIX + 'state') ?? '';
    let parsed: Parsed;
    try {
      parsed = parseAttr(raw);
    } catch (error) {
      ctx.reject((error as ValueError).code ?? 'value-bad', [raw, (error as ValueError).message]);
      return;
    }
    if (!isObject(parsed)) {
      ctx.reject('state-not-object');
      return;
    }
    const given = carriers.get(el);
    if (given !== undefined && !unseeded(given)) {
      /** The declaration was the SEED; live state is data (design §16). */
      ctx.reject('state-reseed-ignored');
      return;
    }
    /**
     * **A NULL-PROTOTYPE CARRIER, because `{}` re-opened what the parser had closed.**
     *
     * `parsed` is null-prototype, so `Object.keys` returns `__proto__` as an ordinary key — and
     * assigning it into a plain object below hit `Object.prototype`'s `__proto__` ACCESSOR and
     * replaced THIS object's prototype with the authored value. `createStore` then wrapped it, so
     * `state.hacked` resolved through the injection while `Object.keys(state)` showed nothing: a
     * state key invisible to enumeration. Scoped to the one region, never `Object.prototype`.
     *
     * The grammar now refuses those names at key parse, which is the real fix. This is the seam
     * fix beside it: the carrier stops depending on what the parser hands it, so a future producer
     * that is not the shared grammar cannot re-open the same hole.
     */
    const initial: Record<string, unknown> = Object.create(null);
    /** Initials evaluate IN DECLARATION ORDER against ancestors + earlier keys (design §20.6) —
     *  the overlay IS the object being built, so `total: price * qty` sees its siblings. */
    for (const key of Object.keys(parsed)) {
      if (key.startsWith('_vd')) {
        ctx.reject('state-reserved-key', [key]);
        continue;
      }
      if (__DEV__ && key.includes('.')) ctx.reject('state-dotted-key', [key]);
      initial[key] = evaluateDeep(el, (parsed as ParsedObject)[key], initial);
    }
    /**
     * **A server carrier is a PLAIN OBJECT, and that is what makes `static: true` honest.**
     *
     * A server render is one shot: the subscriptions a store builds are never fired, so the proxy
     * is pure cost — which is exactly the reasoning behind `renderToString`'s `static` option. But
     * that option also REFUSES writes, because in a reactive render a write that cannot propagate
     * is a silent wrong answer. A directive that seeds state from the request (`query`, `route`,
     * `in-view`) writes, so under `static` it was refused and the page rendered unfiltered — the
     * markup differed between the two modes, breaking the one invariant static rests on.
     *
     * Not using a store here removes the collision at its root rather than negotiating with it:
     * the server pass never depends on reactivity in EITHER mode, so the two render identically by
     * construction, and the ordering reactivity used to provide is supplied explicitly by the
     * fixed-point walk in `renderDirectives`.
     */
    if (given === undefined) {
      carriers.set(el, [onServer() ? initial : core().createStore(initial), initial]);
      return () => carriers.delete(el);
    }
    /** A list's row with state of its own: both are read from the one element. The pack's own keys are not the author's to declare. */
    const keys = Object.keys(initial).filter((key) => {
      if (!(key in given[1])) return true;
      ctx.reject('state-key-given', [key]);
      return false;
    });
    given[3] = true;
    for (const key of keys) given[0][key] = initial[key];
    return () => {
      given[3] = false;
      for (const key of keys) delete given[0][key];
    };
  },
};

/**
 * `state` is ENGINE-OWNED, registered here rather than shipped in a pack: the per-key owner walk,
 * the carriers map, `stateOf` — the engine's whole context layer only functions when something
 * can declare a carrier, so a page wiring nothing but custom directives still gets
 * `data-vd-state`. This is also what lets the packs import nothing from the engine.
 */
byName.set('state', stateDirective);

/* ── delegated events ─────────────────────────────────────────────────────────────────────── */

/** Which event types have a root listener, per root. */
const listening = new WeakMap<Node, Set<string>>();
/** Event types any wired on-* family member has requested (grown by activation scans). */
const wantedTypes = new Set<string>();

const keySuffix = (key: string) =>
  key === ' ' ? 'space' : key.length === 1 ? key.toLowerCase() : key.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

/**
 * **Each element is handled by its NEAREST delegated root only** (2026-10-09). Every activated root keeps its own
 * listener — the document AND each light-DOM component, whose root is the element itself — and a click inside a light
 * component bubbles through both: each asked "is the button inside my root?", both said yes, and one click ran
 * `data-vd-on-click` TWICE (measured in Chrome, Firefox and WebKit: 2, 4, 6; a plain page region 1, 2). Shadow
 * components escaped it only because `contains()` does not cross a shadow boundary. A dispatch at `root` therefore
 * starts past the nearest INNER root listening for this type: everything deeper is that root's. Computed from the path,
 * not remembered — so the same Event dispatched again runs again, and no state is kept between listeners
 * (a per-event record cleared on a microtask would be cleared BETWEEN two listeners of a real click).
 */
const dispatch = (root: Node, event: Event) => {
  const type = event.type;
  const path = event.composedPath();
  const last = path.indexOf(root);
  let from = 0;
  for (let i = last - 1; i >= 0; i--)
    if (listening.get(path[i] as Node)?.has(type)) {
      from = i + 1;
      break;
    }
  for (let i = from; i <= last; i++) {
    const node = path[i];
    if (typeOf.call(node as Node) !== 1) continue;
    const el = node as Element;
    /** Guarded operand first — `on-keydown-enter` beats a bare `on-keydown` (design §6). */
    let raw: string | null = null;
    let attr = '';
    /** Not a module-level Set: one more module variable moves a later one past slot 255, where V8 reads it by a longer instruction. */
    if (type === 'keydown' || type === 'keyup') {
      attr = `${PREFIX}on-${type}-${keySuffix((event as KeyboardEvent).key ?? '')}`;
      raw = valueOf.call(el, attr);
    }
    if (raw === null) {
      attr = `${PREFIX}on-${type}`;
      raw = valueOf.call(el, attr);
    }
    if (raw === null) continue;
    if (node !== root && !contains.call(root, el)) continue;
    if (refused !== null && refused(el)) continue;
    try {
      const parsed = parseAttr(raw);
      if (isObject(parsed)) {
        const outer = firing;
        firing = event;
        try {
          runEvent(el, parsed);
        } finally {
          firing = outer;
        }
      } else reject(el, attr, 'handler-not-object');
    } catch (error) {
      /** As `runAttrAssignments` reports it. */
      reject(el, attr, ...thrownRefusal(error, raw));
    }
  }
};

const listen = (root: Node, type: string) => {
  let set = listening.get(root);
  if (!set) listening.set(root, (set = new Set()));
  if (set.has(type)) return;
  set.add(type);
  root.addEventListener(type, (event) => dispatch(root, event));
};

/* ── activation ───────────────────────────────────────────────────────────────────────────── */

const roots = new Set<Node>();
const observers = new WeakMap<Node, MutationObserver>();
let sheet: CSSStyleSheet | null = null;

/**
 * The observer filters on EXACT registered names (`attributeFilter` cannot prefix-match — the
 * platform limit design §3 records). Family attributes (`on-*`) are unbounded and so unfilterable:
 * their VALUES re-parse at dispatch anyway, and the one blind spot — a never-seen event TYPE added
 * dynamically to an existing element — is the documented §3 limitation, closed by any structural
 * change. When a `wireDirectives` call grows the registry, every live root is RE-observed with the wider filter.
 *
 * Never `disconnect()` first: it empties the queue of records not yet delivered, so a change made in the task that wires
 * a pack was lost. `observe()` again on a target it already watches replaces the options and keeps the queue.
 * It does end the platform's temporary watch on a node removed earlier in the task: a later change inside that node is not
 * delivered, while its removal is, and that tears it down.
 */
const attributeFilter = (): string[] => {
  if (attrsDirty) {
    knownAttrs = [...byName.keys()].map((n) => PREFIX + n);
    if (refused !== null) knownAttrs.push(UNTRUSTED);
    attrsDirty = false;
    for (const root of roots) {
      const observer = observers.get(root);
      if (observer) observe(observer, isDocument(root as Node) ? topOf.call(root as Document) : (root as Node));
    }
  }
  return knownAttrs;
};

const observe = (observer: MutationObserver, target: Node) => {
  observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: attributeFilter() });
};

const directiveFor = (suffix: string): { directive: AnyDirective; selection: unknown } | null => {
  const exact = byName.get(suffix);
  if (exact) return { directive: exact, selection: null };
  for (const f of families) {
    const selection = f.match(suffix);
    if (selection !== null) return { directive: f.directive, selection };
  }
  return null;
};

/**
 * Applies one matched directive to one element — the shared tail of activation, split out so a
 * LATE match (a name the loader just fulfilled) takes exactly the path an eager one does.
 * Event members: a plain bubbling type is PURE DELEGATION — one root listener, zero per-element
 * cost (design §3E). A member marked `special` needs per-element wiring too, so it takes the
 * instance path and the directive's setup reads `ctx.selection`.
 */
const applyHit = (el: Element, attr: string, hit: { directive: AnyDirective; selection: unknown }, root: Node, home?: Node): void => {
  const sel = hit.selection as { type?: string; special?: boolean } | null;
  if (sel?.type && !sel.special) {
    wantedTypes.add(sel.type);
    listen(root, sel.type);
    return;
  }
  activateDirective(el, attr, hit.directive, hit.selection, home);
};

const activateElement = (el: Element, root: Node, home: Node) => {
  /**
   * **A bare element allocates nothing, and one match allocates no list.** Most of a page's elements carry no attribute
   * at all, and most directive elements carry one name; every element used to pay an attributes iterator, a `found`
   * array, a copied pair per match and a sort. A CPU profile of 300 toggle elements per page put ~4 ms of each page's GC
   * on this path (Chromium). So: no attributes, no walk (`hasAttributes` allocates nothing; a bare element has no cloak
   * either); the first match is held as it came from `directiveFor`; a list is made only when a second one arrives,
   * and only then sorted (stable, so equal priorities keep attribute order). Priority order still holds: `state` (10)
   * must exist before reflections read it. A local list, never a reused module one: `applyHit` runs a directive's setup,
   * which can insert and activate elements synchronously, re-entering this function mid-walk.
   */
  if (!hasAny.call(el)) return;
  let firstAttr = '';
  let first: { directive: AnyDirective; selection: unknown } | null = null;
  let more: Array<{ attr: string; hit: { directive: AnyDirective; selection: unknown } }> | null = null;
  for (const { name } of attributesOf.call(el)) {
    if (!name.startsWith(PREFIX)) continue;
    const suffix = name.slice(PREFIX.length);
    if (suffix === 'cloak' || suffix === 'untrusted') {
      /** A marker with no `untrusted` pack refuses nothing: development says so, once per marked element it meets. */
      if (__DEV__ && suffix === 'untrusted' && refused === null) reject(el, name, 'untrusted-not-wired');
      continue;
    }
    const hit = directiveFor(suffix);
    if (!hit) {
      /** A question before a refusal — the loader seam. See `discover`. */
      discover(el, name, suffix);
      continue;
    }
    if (!first) {
      firstAttr = name;
      first = hit;
    } else (more ??= [{ attr: firstAttr, hit: first }]).push({ attr: name, hit });
  }
  if (more) {
    more.sort(byPriority);
    for (const f of more) applyHit(el, f.attr, f.hit, root, home);
  } else if (first) applyHit(el, firstAttr, first, root, home);
  if (has.call(el, CLOAK)) drop.call(el, CLOAK);
};
/** An element's matches in priority order (`activateElement`); 50 when a directive names none. */
const byPriority = (
  a: { hit: { directive: AnyDirective } },
  b: { hit: { directive: AnyDirective } },
): number => (a.hit.directive.priority ?? 50) - (b.hit.directive.priority ?? 50);

const deactivateElement = (el: Element) => {
  const map = instances.get(el);
  if (!map) return;
  for (const attr of [...map.keys()]) deactivateDirective(el, attr);
};

/** `home` is read once per walk: every element one walk visits shares its root (an element root's is its tree's). */
const walk = (node: Node, root: Node, home: Node = rootOf.call(node)) => {
  if (typeOf.call(node) !== 1) return;
  const el = node as Element;
  /**
   * `<template>` content is inert by platform rule, and only one that holds a list's pattern starts at all; a marked
   * subtree is refused (`UNTRUSTED`).
   */
  if ((el.localName === 'template' && !el.hasAttribute(EACH)) || (refused !== null && has.call(el, UNTRUSTED))) return;
  activateElement(el, root, home);
  for (let child = firstOf.call(el); child; child = nextOf.call(child)) walk(child, root, home);
};

const unwalk = (node: Node) => {
  if (typeOf.call(node) !== 1) return;
  deactivateElement(node as Element);
  for (let child = firstOf.call(node); child; child = nextOf.call(child)) unwalk(child);
};

/**
 * **A subtree that moved to another root is torn down**, in `unwalk`'s order (an element, then its children), every
 * instance whose home is not `home`. A move into a shadow root or another document leaves the node connected, so the
 * removal never unwalks it, and activation is idempotent per element and attribute, so the new root's walk found the
 * old instance live and kept it: a directive went on working against the tree it left. Both record paths call this,
 * whichever arrives first: the removal (a connected node now under another root; it tears down only, since the old
 * root cannot know whether the new one is observed, which also serves a second engine copy in an iframe) and the
 * addition (`activateDirective`, at the first live instance the walk re-adds, before it sets up). The second finds
 * every home current and does nothing. An instance already set up under `home` stays: a directive added in the same
 * task as the move and sorting first is set up before the walk reaches the moved one. A home the engine does not
 * observe gets nothing set up until `activate` reaches it. Same-tree moves never get here (`leave` has the one that ends).
 */
const rehome = (node: Node, home: Node) => {
  if (typeOf.call(node) !== 1) return;
  const map = instances.get(node as Element);
  if (map !== undefined) for (const [attr, instance] of [...map]) if (instance._home !== home) deactivateDirective(node as Element, attr);
  for (let child = firstOf.call(node); child; child = nextOf.call(child)) rehome(child, home);
};

/** Whether the node, or something it sits in within its tree, is activated. */
const active = (node: Node): boolean => {
  for (let n: Node | null = node; n !== null; n = nodeOver.call(n)) if (roots.has(n)) return true;
  return false;
};

/**
 * **A subtree that left an activated ELEMENT for a place in the same tree where nothing is activated is torn down.** It is
 * still on the page and its root is the same, so neither `unwalk` nor `rehome` sees it. An activated element inside it
 * keeps what it holds: it is served wherever it stands. Only an element's own observer asks: under an activated document
 * or shadow root, all of the tree is served.
 */
const leave = (node: Node) => {
  if (typeOf.call(node) !== 1 || roots.has(node)) return;
  deactivateElement(node as Element);
  for (let child = firstOf.call(node); child; child = nextOf.call(child)) leave(child);
};

/**
 * **An observer sets up only what is in its own tree when the record is read.** Records describe a task that is over:
 * an element whose attribute was written, whose marker was lifted, or which was added here may since have moved to
 * another root or left the page, and set up from here it would have no observer to tear it down. What moved to a root
 * some engine serves is set up by that root's own addition record.
 */
const onMutations = (root: Node, records: MutationRecord[]) => {
  const top = rootOf.call(root);
  /** An activated element serves part of its tree: what is still in the tree may have left the element. */
  const part = typeOf.call(root) === 1;
  for (const record of records) {
    if (record.type === 'attributes') {
      const el = record.target as Element;
      const attr = record.attributeName!;
      /** The marker arriving tears its subtree down; leaving, it lets the subtree activate unless another refuses it. */
      if (attr === UNTRUSTED) {
        if (has.call(el, UNTRUSTED)) unwalk(el);
        else if (!refused!(el)) {
          const home = rootOf.call(el);
          if (home === top && (!part || active(el))) walk(el, root, home);
        }
        continue;
      }
      /**
       * The directive's own write-back, still in place, is not a new value: the instance already holds what a rebuild
       * from it would build, so it stays. Once: the next write of that value is the author's and rebuilds.
       */
      const map = instances.get(el);
      const own = map?.get(attr);
      if (own !== undefined) {
        if (own._seen !== own._raw && own._seen !== null && valueOf.call(el, attr) === own._seen) {
          own._raw = own._seen;
          continue;
        }
        /**
         * Set up under another root and not here: its own observer has the record, or the move's record tears it down
         * (`rehome`). The root is read only when they differ, as they do for good in a container activated while detached
         * and then inserted, whose writes are this observer's.
         */
        if (own._home !== top && rootOf.call(el) !== top) continue;
        /** Value change = rebuild: teardown the old parse's instance, activate the new. */
        deactivateInstance(el, attr, map!, own);
      }
      if (has.call(el, attr) && !(refused !== null && refused(el))) {
        const home = rootOf.call(el);
        if (home !== top || (part && !active(el))) continue;
        const hit = directiveFor(attr.slice(PREFIX.length));
        const sel = hit?.selection as { type?: string; special?: boolean } | null;
        if (hit && (!sel?.type || sel.special)) activateDirective(el, attr, hit.directive, hit.selection, home);
      }
      continue;
    }
    /**
     * **A node still in the document did not leave — it MOVED, and tearing it down is wrong.**
     *
     * A move is delivered as a removal plus an addition, so this tore every directive on the moved
     * subtree down and built it again: `data-vd-init` ran twice on one page load, teardowns fired
     * for elements that never went anywhere, and any per-instance state closed over by `setup` was
     * silently discarded. Wrapping children in a container — something layout code does constantly
     * — was enough to trigger it.
     *
     * `isConnected` at PROCESSING time is the whole test. Records arrive in a microtask batch after
     * the DOM has settled, so a genuine removal reads false and a move reads true; the re-addition
     * in the same batch then finds the instances still live and returns, because activation is
     * idempotent per element and attribute.
     */
    for (const node of record.removedNodes)
      if (!isOnPage.call(node)) unwalk(node);
      else if (rootOf.call(node) !== top) rehome(node, rootOf.call(node));
      else if (part && !active(node)) leave(node);
    /** A node added under a marker is refused, and a live subtree moved under one is torn down. */
    for (const node of record.addedNodes)
      if (refused !== null && refused(node)) unwalk(node);
      else {
        const home = rootOf.call(node);
        if (home !== top) rehome(node, home);
        else if (!part || active(node)) walk(node, root, home);
      }
  }
};

const BASE_CSS = `[hidden]{display:none!important}[${CLOAK}]{display:none!important}`;

/** Realm-safe: a Document is nodeType 9 — `instanceof Document` binds to ONE realm's global and
 *  is undefined in a bare harness, the exact trap the slots module documents for `Event`. */
const isDocument = (root: Node): root is Document => root === globalThis.document || typeOf.call(root) === 9;

const adopt = (root: Document | ShadowRoot) => {
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(BASE_CSS);
    }
    /** APPEND, never assign — coexists with @verajs/styles and any other adopter (design §20.2). */
    if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  } catch {
    const doc = isDocument(root) ? root : root.ownerDocument!;
    const style = doc.createElement('style');
    style.textContent = BASE_CSS;
    (isDocument(root) ? root.head : root).appendChild(style);
  }
};

export const activate = (root: Document | ShadowRoot | Element) => {
  /** On a server there is nothing to observe and no event to wait for: evaluate once and stop.
   *  Delegating rather than refusing is what makes `wire([directives])` correct in both runtimes
   *  — the app says what it wants, and where it runs decides what that means. */
  if (onServer()) {
    renderDirectives(root);
    return;
  }
  if (roots.has(root)) return;
  roots.add(root);
  adopt(typeOf.call(root) === 1 ? (rootOf.call(root) as Document | ShadowRoot) : (root as Document | ShadowRoot));
  const target: Node = isDocument(root as Node) ? topOf.call(root as Document) : (root as Node);
  const observer = new MutationObserver((records) => onMutations(root, records));
  observe(observer, target);
  observers.set(root, observer);
  if (refused !== null && refused(target)) return;
  if (typeOf.call(target) === 1) walk(target, root);
  else for (let c = (target as unknown as ParentNode).firstElementChild; c; c = nextOf.call(c)) walk(c, root);
};

/**
 * The symmetric half of `activate`, and it must TEAR DOWN — not merely stop watching.
 *
 * It used to disconnect the observer and forget the root, which reads as "deactivate" and is not:
 * every `every` interval kept ticking, every `sync`/`copy`/`scroll-to` listener stayed attached,
 * every `focus-trap` stayed on the module-level stack and every `scroll-lock` stayed counted. The
 * constraint set says it plainly — *timers leak without teardown, and the ENGINE owns teardown* —
 * and this was the one door that did not. Nothing caught it because the export had no caller and
 * no test; found in the pre-publication API audit.
 */
export const deactivate = (root: Document | ShadowRoot | Element) => {
  if (!roots.delete(root)) return;
  observers.get(root)?.disconnect();
  observers.delete(root);
  const target: Node = isDocument(root as Node) ? topOf.call(root as Document) : (root as Node);
  if (typeOf.call(target) === 1) unwalk(target);
  else for (let c = (target as unknown as ParentNode).firstElementChild; c; c = nextOf.call(c)) unwalk(c);
};

/* ── server rendering (design §9) ─────────────────────────────────────────────────────────── */

/**
 * **One evaluator, two runtimes.** The server runs the SAME parse, the SAME context resolution
 * and the SAME `apply` the browser runs — it simply runs them ONCE and attaches nothing. That is
 * the whole anti-drift argument of §9: a separate server-side guesser (WP's `initial_truth`) is
 * two implementations of one truth, and they diverge. Here the attribute IS the state source on
 * both sides, so hydration has nothing to reconcile — the client re-derives the same answer,
 * idempotently, and a mismatch is structurally impossible rather than merely tested for.
 *
 * What runs here and what does not follows the directive's own `ssr` declaration (see the
 * contract): absent means behavioral — handlers, timers, focus, clipboard — and behavioral means
 * nothing to say before an event exists. `state` is the exception the ENGINE owns rather than a
 * pack: context has to be seeded or every reflection reads undefined, and its setup is a store
 * and nothing else.
 *
 * Handlers are the interesting non-case: they need no server pass at all, because they are not
 * hydrated in the first place. `data-vd-on-click="{ open: !open }"` IS the handler, delegation
 * matches it at dispatch, and one root listener serves every element the server ever wrote —
 * so a server-rendered page is interactive the moment the engine boots, at a cost independent
 * of how much markup arrived.
 */

/** The shim's own published marker — the same signal `boot()` already trusts. */
const onServer = (): boolean => (globalThis as { _$ssr$?: boolean })._$ssr$ === true;

/**
 * Every directive NAME this process has rendered, unclaimed ones included — unclaimed is
 * precisely the interesting set, because those are the lazily-loadable packs whose modules a
 * server should preload. Drained by `takeDirectiveNames()`, so a caller reads one render's worth:
 * `renderToString` serializes its renders, which is what makes a module-level set correct here.
 */
const seenNames = new Set<string>();

/**
 * The names seen since the last call, and clears them. Hand them to
 * `directiveLoader(...).url(name)` to emit `<link rel="modulepreload">` — the server sees every
 * attribute, so the discover-then-fetch waterfall never has to happen for first paint.
 */
export const takeDirectiveNames = (): string[] => {
  const names = [...seenNames];
  seenNames.clear();
  return names;
};

const renderElement = (el: Element): void => {
  const found: Array<{ attr: string; directive: AnyDirective; selection: unknown }> = [];
  for (const { name } of el.attributes) {
    if (!name.startsWith(PREFIX)) continue;
    const suffix = name.slice(PREFIX.length);
    if (suffix === 'cloak' || suffix === 'untrusted') continue;
    seenNames.add(suffix);
    const hit = directiveFor(suffix);
    /** No refusal for an unknown name here: the client asks its loader chain, and a server that
     *  rejected would record a refusal about a pack the browser is about to fetch. */
    if (hit) found.push({ attr: name, ...hit });
  }
  found.sort((a, b) => (a.directive.priority ?? 50) - (b.directive.priority ?? 50));

  for (const f of found) {
    const ctx = ctxFor(el, f.attr, f.selection);
    try {
      /** Context first, and engine-owned: `state`'s setup is a store and a teardown, nothing else. */
      if (f.directive === stateDirective) {
        /** The walk may run more than once (below); a carrier is seeded on the first pass only,
         *  or the second would refuse itself with `state-reseed-ignored` and discard the writes
         *  the first pass had just made. */
        const held = carriers.get(el);
        if (held === undefined || unseeded(held)) stateDirective.setup?.(el, ctx);
        continue;
      }
      const mode = f.directive.ssr;
      if (!mode) continue;
      const parsed = parseFor(el, f.attr, f.directive);
      if (parsed === REFUSED) continue;
      const value = f.directive.value === 'none' ? undefined : evaluate(el, parsed);
      if (typeof mode === 'function') {
        mode(el, value, ctx);
        continue;
      }
      /** `ssr: true` — resolve the apply exactly as activation does, then call it ONCE: no hook,
       *  no subscription, nothing retained past this render. */
      let apply = f.directive.apply;
      if (f.directive.setup) {
        const out = f.directive.setup(el, ctx);
        if (out && typeof out === 'object' && out.apply) apply = out.apply;
      }
      apply?.(el, value, ctx);
    } catch (error) {
      /** Quarantined per instance, exactly as the client quarantines — a refusal is a sentence in
       *  the registry, never a failed page. */
      rejectThrown(el, f.attr, error);
    }
  }

  /**
   * And the cloak comes off. It exists to hide markup whose reflections have not run yet — and
   * they have now, so leaving it would hide CORRECT content until the client booted, which is
   * the very flash it was written to prevent, inverted.
   */
  if (el.hasAttribute(CLOAK)) el.removeAttribute(CLOAK);
};

const serverWalk = (node: Node): void => {
  if (node.nodeType !== 1) return;
  const el = node as Element;
  if ((el.localName === 'template' && !el.hasAttribute(EACH)) || (refused !== null && el.hasAttribute(UNTRUSTED))) return;
  renderElement(el);
  for (let child = el.firstElementChild; child; child = child.nextElementSibling) serverWalk(child);
};

/**
 * Whether `@verajs/ssr` rendered this component from a tag on or under `data-vd-untrusted` (`_$covered$`, written by
 * that package and read here, so never mangled). It renders a component detached, so the pack's climb ends at the
 * component; its nested components are asked one by one, each at its own settle.
 */
const servedCovered = (target: Node): boolean =>
  (((target as ShadowRoot).nodeType === 11 ? (target as ShadowRoot).host : target) as { _$covered$?: boolean })._$covered$ === true;

/**
 * Evaluates a subtree's declarative directives into the markup, once. Called automatically for
 * every component root during an `@verajs/ssr` render (the `'init'` connector detects the shim),
 * so an app that wires directives is correct when server-rendered with no server-specific setup
 * at all. Exported for a root the connector never sees — a hand-built shell, a test.
 *
 * **Returns nothing: `takeDirectiveNames()` is the one door to the names.** It used to also return
 * the names new to this subtree, which is a second, subtly different answer to the same question —
 * per-root and per-render disagree the moment a page has two components, and a preload list wants
 * the page. Keeping both meant computing both, and the cost was not theoretical: the subtree answer
 * needed a snapshot of every name seen so far, allocated per component root per render.
 */
export const renderDirectives = (root: Document | ShadowRoot | Element): void => {
  const target: Node = isDocument(root as Node) ? (root as Document).documentElement : (root as Node);
  if (refused !== null && (refused(target) || /*@__NOINLINE__*/ servedCovered(target))) return;
  const walk = () => {
    if (target.nodeType === 1) serverWalk(target);
    else for (let c = (target as unknown as ParentNode).firstElementChild; c; c = c.nextElementSibling) serverWalk(c);
  };

  /**
   * **A FIXED POINT, not a cascade.** On the client, a directive that seeds state and one that
   * reads it are connected by the store: order does not matter because the reader re-runs when the
   * value lands. The server has no store (see the carrier note), so the ordering has to be
   * explicit — and document order is not it: `region` publishes `counts` that a `data-vd-text`
   * ABOVE it reads, and no single traversal satisfies both directions.
   *
   * So the pass repeats while it is still changing state, which reaches the same answer the client
   * reaches, from any starting order. Convergence is not an assumption: reflections compare before
   * they write (the rule `region`'s own fixed-point test pins), so a settled page writes nothing on
   * the following pass. A page that does not settle is a directive violating that rule, and it is
   * told so rather than being allowed to spin — with the last pass's markup kept, because a
   * partially-derived page is still a readable one.
   *
   * The cost is one extra walk on a page that seeds and none on a page that does not.
   */
  const LIMIT = 5;
  let passes = 0;
  for (;;) {
    const mark = serverWrites;
    walk();
    if (serverWrites === mark) break;
    if (++passes >= LIMIT) {
      reject(target as Element, 'render', 'server-unsettled', [String(LIMIT)]);
      break;
    }
  }
};

/* ── boot + settled ───────────────────────────────────────────────────────────────────────── */

let booted = false;
const boot = () => {
  if (booted) return;
  /** Never under the SSR shim — the server renders once and flattens (the slots precedent). */
  if (typeof document === 'undefined' || (globalThis as { _$ssr$?: boolean })._$ssr$) return;
  booted = true;
  const go = () => activate(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true });
  else go();
};

/**
 * Resolves when activation and pending directive effects have flushed — the testing/e2e primitive
 * (design §20.8). Two scheduler turns mirrors the house `frame()` idiom.
 */
export const settled = (): Promise<void> =>
  new Promise((resolve) => {
    const turn = (n: number) => {
      if (n === 0) return resolve();
      const raf = (globalThis as { requestAnimationFrame?: (cb: () => void) => void }).requestAnimationFrame;
      if (raf) raf(() => setTimeout(() => turn(n - 1), 0));
      else setTimeout(() => turn(n - 1), 0);
    };
    turn(2);
  });

/* ── the engine layer on the kernel (`reactivity`) ─────────────────────────────────────────── */

/**
 * The kernel this engine layer is wired into, or null while it runs its own walker. Module state for the reason
 * `byName` is: one engine layer per copy, wired into the page's one kernel.
 */
let host: KernelSeams | null = null;

/**
 * **One engine descriptor as one kernel directive.** The kernel finds, orders (by `priority`), watches and tears down;
 * the engine does what it always did per instance: parse by value class, build the `Ctx`, run `setup`, run `apply` in
 * core's hook, and quarantine a throw (`activateDirective` / `deactivateDirective`). A family member (`on-click`,
 * `bind-value`) arrives here by its full name with what its family's `match` selected, the first time the kernel's walk
 * meets it (the `family` seam below).
 *
 * A plain bubbling `on-*` member keeps the engine's delegation: it starts no instance, and asks for one listener per
 * type on the element's own root (`getRootNode()`: the document or the shadow root it sits in), where the engine's
 * walker added one on every root it observed. The root an element sits in is the only one its events can be
 * delegated from, so the listener lands where it is needed and nowhere else.
 */
const toKernel = (d: AnyDirective, name: string, selection?: unknown): KernelDirective => {
  const attr = `data-vd-${name}`;
  const sel = selection as { type?: string; special?: boolean } | undefined;
  return {
    name,
    priority: d.priority ?? 50,
    init(el: Element) {
      const root = rootOf.call(el);
      /**
       * The base sheet (`[hidden]` and the cloak rule), once per root this layer serves: the engine's walker adopted
       * it on every root it observed. `listening` already holds one entry per served root (for delegation), so it
       * marks the adoption too, with no second record.
       */
      if (!listening.has(root)) {
        listening.set(root, new Set());
        adopt(root as Document | ShadowRoot);
      }
      if (sel?.type && !sel.special) {
        wantedTypes.add(sel.type);
        listen(root, sel.type);
        return;
      }
      activateDirective(el, attr, d, selection);
      return { destroy: () => deactivateDirective(el, attr) };
    },
  };
};

/** Hand the kernel an exact-named descriptor now; a family waits for the kernel's walk to name its members. */
const offer = (d: AnyDirective): void => {
  if (typeof d.name === 'string') host!.directive(toKernel(d, d.name));
};

/**
 * **The `family` seam: a name no exact directive holds, answered by the first family that matches it.** The kernel
 * registers the answer as an exact name, so each member is asked for once per page.
 */
const family = (name: string): KernelDirective | undefined => {
  for (const f of families) {
    const selection = f.match(name);
    if (selection !== null) return toKernel(f.directive, name, selection);
  }
  return undefined;
};

/**
 * **`reactivity` — wire the engine layer into the kernel:** `wireDirectives([reactivity, interactions, sensors])`, in
 * any order. It registers what it already holds (the `state` directive) with the kernel, contributes the `reactivity`
 * registrar a bridged pack hands itself to. A pack wired before it found no registrar and left its item on a list it
 * contributed under the same name: `reactivity` points that list's `push` at the registrar, so a pack wired later
 * reaches it through the same call, then takes every waiting pack off the list.
 */
export const reactivity = (seamsIn: KernelSeams): void => {
  host = seamsIn;
  for (const d of byName.values()) offer(d);
  seamsIn.contribute('family', family);
  /**
   * `data-vd-cloak` comes off once the element's own directives have started, as the engine's walker took it off:
   * a kernel directive ordered after every other (the highest priority any pack uses is 70).
   */
  seamsIn.directive({ name: 'cloak', priority: 1e9, init: (el) => void el.removeAttribute(CLOAK) });
  const waiting = seamsIn.seam('reactivity');
  /**
   * Only an unclaimed list is taken: one with no `push` of its own yet. Nothing there, a registrar there, or a list an
   * engine layer already re-pointed (this layer wired twice, or a second engine copy on the page) goes to `contribute`,
   * which contributes the registrar when the name is free and otherwise refuses by name, so the first layer keeps every
   * pack wired later. An own-property test, not a comparison with `[].push`: a list made in another realm (an iframe's
   * pack wired into this kernel) has another realm's `push`, and would read as held and never drain.
   */
  if (!Array.isArray(waiting) || Object.hasOwn(waiting, 'push')) return seamsIn.contribute('reactivity', registrar);
  (waiting as BridgeRegistrar).push = add;
  for (const item of waiting.splice(0)) add(item);
};

/** The core-connector: `wire([directives])` in core registers component roots — open OR closed. */
export const directives = {
  /**
   * **The point differs by runtime, and that is why one wiring is correct in both.**
   *
   * In a browser, `'init'` — after the shadow root exists and before the first render, so an
   * observer is watching by the time anything is rendered into it.
   *
   * On a server there is no observer, and `'init'` fires before the first render: a one-shot pass
   * there would walk an EMPTY root and evaluate nothing (measured — it is how this was found).
   * `'settle'` is the moment @verajs/ssr publishes for exactly this: lifecycle run, frames
   * drained, markup about to be serialized. Chosen at module evaluation because the shim is
   * installed before the app is imported (the SSR package's own documented rule, and the same
   * marker `boot()` already trusts), so the descriptor is simply *the right one* rather than a
   * branch taken at every element.
   */
  on: (onServer() ? 'settle' : 'init') as 'init',
  priority: 40,
  connect: adoptCore,
  fn: (element: HTMLElement) => {
    claim();
    const el = element as unknown as Record<string, ShadowRoot | null | undefined>;
    /** `_shadowRoot` is the server's own field — a CLOSED root is null on `shadowRoot` in both
     *  runtimes, and the server still serializes it, so it must still be evaluated. */
    const root = el['_$r$'] ?? el['_shadowRoot'] ?? element.shadowRoot ?? element;
    /**
     * A light-DOM component inside a root that is already active is already watched: that root's observer sees every
     * node rendered into it. A second observer on the element itself made every rendered node arrive twice, scanned
     * twice and set up once (1,801 records and 3,306 element scans per page of 300 toggles, against 301 and 1,206 for
     * the same page in shadow roots); skipping it read 4.2 / 8.9 / 3.4 ms faster per page in Chromium 159, Firefox 159
     * and WebKit 27.2, on a noise of 0.4 ms or less. A component outside any active root still gets its own observer.
     */
    if (root === element && roots.has(element.getRootNode())) return;
    activate(root as ShadowRoot | Element);
  },
};
