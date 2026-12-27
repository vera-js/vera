/**
 * THE DIRECTIVE KERNEL — the smallest thing that does the five jobs, and nothing else.
 *
 * Find directives · wire them · watch for changes · rebuild on attribute edit · tear down on
 * removal — across shadow roots. Everything the engine also carries is deliberately absent and
 * belongs behind its own import: context and state, expression evaluation, actions, payloads,
 * delegated events, the rejections registry, the loader, SSR, the substrate.
 *
 * **It is a HOST, not a framework.** It does nothing without a directive, and the layers that make
 * it useful compose onto it by contributing seams (`KernelSeams`) rather than by being known to it.
 * That is what lets the engine be composed onto this file later rather than merge two wiring functions.
 *
 * **ONE REALM BY DEFAULT.** `boot` observes the module-global `document` — the realm this module was
 * evaluated in. A second realm (a portaled window, an iframe, a popout) has its OWN `document` that
 * this never sees, so it needs an explicit `observe(thatDocument)`. That is the whole of the
 * arrangement: there is no scan of `window.frames` and no attempt to detect one, because a kernel
 * that reached into realms it was not given would be watching documents its page never asked it to.
 *
 * Two mechanisms are taken from the engine rather than reinvented: the derived `attributeFilter` and
 * the SSR boot refusal. Parity with the engine is the bar until it is composed onto this kernel, so
 * where a behavior already exists there, this file ports it.
 */
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { own, ownOfDocument } from './own-reads.js';
import type { KernelConnector, KernelDirective, KernelInstance, KernelRoot, KernelSeams, KernelWirable, Own } from './types.js';


/**
 * **This copy's attribute prefix**: `data-vd-`, or `data-<ns>-vd-` once `namespace(ns)` is called before wiring. The
 * namespace goes BEFORE `vd`, so a namespaced attribute never starts with the default prefix: the default kernel never
 * reads `data-acme-vd-motion` as a directive named `acme-motion`, and `vd-` divides namespace from name unambiguously
 * (a directive name can hold a dash). That holds because no namespace has a `vd` segment: one kernel's prefix starts
 * another's only then (`namespace('vd')` would make `data-vd-vd-`, which the default kernel reads as directive `vd-…`;
 * `a-vd-b` would make `data-a-vd-b-vd-`, which kernel `a` reads as directive `b-vd-…`), so `namespace` refuses one.
 */
let NS = '';
let PREFIX = 'data-vd-';

/**
 * **The security marker: nothing activates inside a subtree carrying it, however deeply nested.**
 *
 * Ruled 2026-09-14. The threat model is user-written HTML inside a page-written ancestor: the page
 * marks the region, and user content can only ever ADD the marker (switching more off), never remove
 * it, because it sits above anything the user can write. Defences against a page removing its own
 * marker are explicitly OUT OF SCOPE — a page script that can do that can do anything.
 *
 * Inclusive of the marked element itself: when in doubt, refuse (principle 8).
 *
 * **Never namespaced.** A refusal must hold for every kernel on the page: a page's `data-vd-untrusted` around user
 * content also switches off a namespaced widget's directives inside it, and the other way round.
 */
const UNTRUSTED = 'data-vd-untrusted';
const MARKED = `[${UNTRUSTED}],[${UNTRUSTED}] *`;

/**
 * **Strict mode is a deliberate switch, not a side effect of calling `trust()`.** Ruled: calling
 * `trust()` alone must not silently harden a whole page — a component trusting its own root would
 * otherwise turn every untrusted-by-omission element on the page off, which is a page-wide
 * behavior change from a local call.
 *
 * ONE-WAY. Allowing it off again would let any later script un-harden the page, which is the
 * opposite of the direction the marker establishes.
 */
let hardened = false;

/** Trusted subtree roots — elements AND shadow roots. Weak: trusting a node never keeps it alive. */
const trusted = new WeakSet<Node>();

/** Called on the node, never asked of it: a form's field can stand in for any of them (`own-reads.ts`). */
const [parentOf, rootOf, typeOf, isOnPage, childrenOf, firstOf, lastOf, matches, has, hasAny, namesOf, valueOf] = own(
  'parentNode getRootNode nodeType isConnected children firstElementChild lastElementChild matches hasAttribute hasAttributes getAttributeNames getAttribute',
) as [Own<Node | null>, Own<Node>, Own<number>, Own<boolean>, Own<HTMLCollection>, Own<Element | null>, Own<Element | null>, Own<boolean>, Own<boolean>, Own<boolean>, Own<string[]>, Own<string | null>];
const [topOf, allOf] = ownOfDocument('documentElement querySelectorAll') as [Own<Element | null>, Own<NodeListOf<Element>>];

/**
 * **May this element activate? One walk, and THREE answers — because two of them are not the same
 * kind of "no".**
 *
 *   `REFUSED`  a `data-vd-untrusted` marker sits on or above it. A decision, and a permanent one
 *              for as long as the marker is there.
 *   `ALLOWED`  nothing refuses it and, under strict mode, something above it is trusted.
 *   `WAITING`  strict mode is on and nothing above it is trusted YET.
 *
 * **Collapsing `WAITING` into `REFUSED` breaks the documented correct call.** The add path tears
 * down what it may not run, so that a live element moved into a marked region cannot keep running —
 * and teardown releases nested shadow roots. Applied to `WAITING`, that means appending an ordinary
 * untrusted component under strict mode RELEASES its shadow root, and `trust(this.shadowRoot)`
 * afterwards has nothing left to activate: the root is no longer observed. Measured — the trap test
 * failed on exactly this, with the recommended call producing nothing.
 *
 * So refusal tears down and waiting merely declines. A waiting subtree keeps its observers, because
 * the entire point of `trust()` after boot is that it can stop waiting.
 *
 * The marker wins wherever it appears, not merely where it appears first: the ruling states a
 * marked region inside a trusted one; the reverse is not stated, so the walk keeps climbing after
 * finding trust. Principle 8 — when in doubt, refuse.
 */
const REFUSED = 0;
const ALLOWED = 1;
const WAITING = 2;

const status = (element: Element): 0 | 1 | 2 => {
  let permitted = !hardened;
  /**
   * A tree at a time: one native `matches` in each, then from its root to the host. A trusted root is met as the last parent.
   * The selector climbs, not `closest`: 16 deep, WebKit takes 444 ns for `closest` and 289 for this, Chromium 233 and 176, Firefox 200 and 222.
   */
  for (let node: Node | undefined = element; node; ) {
    if (matches.call(node, MARKED)) return REFUSED;
    for (let at: Node | null = permitted ? null : node; at; at = parentOf.call(at)) if (trusted.has(at)) permitted = true;
    const root: Node = rootOf.call(node);
    /** Decided by the type, never by `host` being there: a link has one of its own, a string. */
    node = typeOf.call(root) === 11 ? (root as ShadowRoot).host : undefined;
  }
  return permitted ? ALLOWED : WAITING;
};

/* ── registry ─────────────────────────────────────────────────────────────────────────────── */

/** name -> the directive that claims it. */
const wired = new Map<string, KernelDirective>();

/**
 * Every attribute name the registry knows, and whether it needs rebuilding.
 *
 * **The observer's `attributeFilter` is DERIVED from this, not fixed at `observe()` time.** A filter
 * captured when observation starts silently stops seeing a name wired later — the kind of gap that
 * reads as "the directive simply doesn't work". The probe kernel omitted the filter entirely for
 * exactly this reason; the old engine solved it with this pair (`knownAttrs`/`attrsDirty`), so this
 * ports that rather than inventing a third answer.
 */
let knownAttrs: string[] = [];
let attrsDirty = true;

/** element -> the live instance per directive name, so an edit rebuilds exactly one and a removal
 *  tears down all of them. Weak: the kernel never keeps a detached element alive. */
const live = new WeakMap<Element, Map<string, KernelInstance>>();

/**
 * Roots already observed, and the observer watching each, so re-entering one is free.
 *
 * A Set BESIDE the WeakMap because the filter has to be widened on EVERY live root when a name is
 * wired late, and a WeakMap cannot be walked. The old engine keeps the same pair for the same
 * reason. The retention is bounded by the number of shadow roots a page opens, and a root whose
 * host is gone holds only an observer that will never fire.
 */
const watched = new WeakMap<KernelRoot, MutationObserver>();
const roots = new Set<KernelRoot>();

/** Attach (or re-attach) the observer for one root with the CURRENT filter. */
const attach = (root: KernelRoot, observer: MutationObserver): void => {
  const host = typeOf.call(root) === 9 ? topOf.call(root)! : root;
  observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: attrsFor() });
};

const nameOf = (attribute: string): string | null =>
  attribute.startsWith(PREFIX) ? attribute.slice(PREFIX.length) : null;

const attrsFor = (): string[] => {
  if (attrsDirty) {
    /** The marker is always watched, wired or not: the filter is what decides which attribute
     *  changes are delivered at all, so leaving it out would make marking at runtime invisible. */
    knownAttrs = [UNTRUSTED, ...[...wired.keys()].map((name) => PREFIX + name)];
    attrsDirty = false;
  }
  return knownAttrs;
};

/**
 * **When the registry grows, every LIVE root is re-observed with the wider filter.**
 *
 * This is the whole point of deriving the filter: one captured at `observe()` time stops seeing a
 * name wired afterwards, and the symptom is a directive that silently never activates on an edit.
 * Ported from the old engine, which widens the same way.
 */
const widen = (): void => {
  /**
   * **Only when the attribute set actually changed.** `wireDirectives` calls this every time, and a
   * call that wired nothing new has nothing to widen — the dirty flag already knows.
   */
  if (!attrsDirty) return;
  for (const root of roots) {
    const observer = watched.get(root);
    /**
     * **NEVER `disconnect()` first, and this is a correctness rule rather than an optimization.**
     *
     * Per the DOM spec `disconnect()` EMPTIES the observer's pending record queue, and mutations
     * already made in this task are sitting in it — they are delivered at the microtask checkpoint,
     * not synchronously. So a page that mutates the DOM and then wires a pack in the SAME task lost
     * every record: the removal, so `destroy` never ran and a live directive stayed on a detached
     * node; and the addition, so the new element never activated. Late activation does not rescue
     * it either, since that only rescans names the call NEWLY wired. A route change that swaps
     * markup and then wires the page's directives is exactly this shape.
     *
     * Calling `observe(target, options)` again for a target the observer already watches REPLACES
     * its options and KEEPS the queue — measured: re-observe after `disconnect()` delivered no
     * records, re-observe without it delivered them. That is all the widening ever needed.
     */
    if (observer) attach(root, observer);
  }
};

/* ── the error sink ───────────────────────────────────────────────────────────────────────── */

/**
 * Where a problem goes when no layer has contributed a richer reporter.
 *
 * **Every `console.warn`/`console.error` the framework prints starts `[vera]`** so one filter finds
 * all of them (`tests/diagnostics-convention.test.mjs` asserts it across every source file). The
 * prose is behind `__DEV__` AT THE CALL SITE, measured: a guard inside the reporter leaves every
 * caller's template literal in the production bundle.
 *
 * The codes are unprefixed — `seam-taken`, not `kernel-seam-taken` — because this line already says
 * which layer is speaking, and repeating it in five string literals cost bytes in every build to say
 * the same word twice in every message.
 */
let sink: (element: Element | null, code: string, args?: readonly string[]) => void = (_element, code, args) => {
  if (__DEV__) console.warn(diagnostic('directives', 'kernel', code, PROSE[code]?.(...(args ?? []))));
};

/**
 * **A name the kernel does not know, offered to whoever might.**
 *
 * The kernel keeps only this much of the loader (*"unknown `data-vd-*` name, ask a
 * loader"*). It does not fetch, queue or retry — an autoloader contributes the hook and owns all of
 * that, and without one an unknown name is silently ignored exactly as before.
 *
 * **Once per NAME, not per element**, and that is what late activation buys. The old engine had to
 * hand the loader every waiting element, because wiring a pack later activated nothing and the
 * loader had to replay them itself. Here `activateLate` finds them with one `querySelectorAll` when
 * the pack arrives, so the hook needs only to say WHICH name is missing — and a page with fifty
 * elements carrying one unknown name asks once rather than fifty times.
 */
const MISS_SEAM = 'miss';
let askLoader: ((name: string) => void) | null = null;
/** Names already offered, so a repeated miss costs a Set lookup rather than a request. */
const asked = new Set<string>();

const miss = (name: string, found: Array<{ name: string; directive: KernelDirective }>): void => {
  /**
   * **A family member (`on-click`, `bind-value`) becomes an exact name the first time it is seen.** The engine layer
   * contributes one `family` seam that answers a name no exact directive holds; what it returns is registered like any
   * wired name, so the strict sweep and attribute records treat it as one from then on, and it joins the element's
   * sorted pass now. Offering it to the loader instead costs no kernel bytes but starts the first carrier of each member
   * outside that pass, out of priority order.
   *
   * Here, not in `activateOwn`: inline there it added about 0.25% to Firefox's instructions for a cold activation of 100
   * elements whose names all matched (it never ran); a matched name now runs what it did without a family.
   */
  const directive = (seamsByName.get('family') as ((name: string) => KernelDirective | undefined) | undefined)?.(name);
  if (directive) {
    register(directive);
    found.push({ name, directive });
  } else if (!asked.has(name)) {
    /**
     * **Recorded even when NO loader is wired**, which is the whole point of the backlog: the common
     * shape is markup already on the page and an autoloader imported afterwards, so the misses that
     * matter most happen before anything can answer them. Guarding on `askLoader` here left the set
     * permanently empty and the replay with nothing to replay — measured, the late-loader case saw
     * none of the names the first scan had already walked past.
     *
     * The set is bounded by the number of DISTINCT unknown names in the markup, not by elements.
     */
    asked.add(name);
    askLoader?.(name);
  }
};

/* ── the seam object, which layers contribute to ──────────────────────────────────────────── */

/** Contributed seams, by name. One holder per name — a second claim is refused, never overwritten. */
const seamsByName = new Map<string, unknown>();

/**
 * **The one contributed seam the kernel reads itself: a richer reporter.**
 *
 * A composing layer — the engine, once composed onto the kernel — knows how to turn a code into a sentence with the
 * element, the attribute and the fix in it. The kernel does not and should not; its own sink is the
 * floor that keeps a bare kernel diagnosable.
 *
 * It is a CONTRIBUTED seam rather than a dedicated setter so that `contribute`'s one-holder rule
 * applies to it unchanged: a second layer claiming the reporter is refused by name, exactly like any
 * other collision, instead of silently replacing the first. Two reporters is the same mistake as two
 * grammars, and it would be invisible — the losing layer's diagnostics would simply stop appearing.
 */
const REPORT_SEAM = 'report';

const contribute = (name: string, value: unknown): void => {
  if (seamsByName.has(name)) {
    /** Two layers claiming one seam is a mistake, and choosing a winner would be the kernel guessing
     *  at an intent nobody expressed. Refused by name so the author learns which two collided. */
    sink(null, 'kernel-seam-taken', [name]);
    return;
  }
  if (name === MISS_SEAM) {
    /** Checked before it is stored, for the reason the reporter gives: an uncallable hook fails at
     *  the first unknown name, which is the moment it exists to handle. */
    if (typeof value !== 'function') {
      sink(null, 'kernel-seam-not-callable', [name]);
      return;
    }
    askLoader = value as (name: string) => void;
    if (__DEV__) claim(PREFIX);
    /**
     * **The seam is CLAIMED before the backlog is replayed.** Replaying first meant a loader that
     * threw on its first offer left `seamsByName` without the entry, so a second loader could take
     * a name the first already holds — the one-holder rule broken by an exception. Claim, then
     * replay: names missed before the loader wired are still offered, and a throw during that
     * cannot hand the seam to someone else.
     */
    seamsByName.set(name, value);
    for (const already of asked) askLoader(already);
  }
  if (name === REPORT_SEAM) {
    /**
     * Checked before it is stored, because an uncallable reporter does not fail here — it fails at
     * the first diagnostic, which is the worst possible moment: the kernel would throw while trying
     * to explain something else, and the original problem would never be printed.
     */
    if (typeof value !== 'function') {
      sink(null, 'kernel-seam-not-callable', [name]);
      return;
    }
    sink = value as typeof sink;
  }
  seamsByName.set(name, value);
};

const seams = (): KernelSeams => ({
  _$seams$: true,
  directive: register,
  /**
   * Late-bound through `sink` on purpose, NOT `report: sink`. A seams object handed to a connector
   * before the reporter was contributed must still route through the richer one afterwards —
   * otherwise whichever layers wired first would keep the bare sink forever, and which diagnostics
   * a page gets would depend on wiring order.
   */
  report: (element, code, args) => sink(element, code, args),
  contribute,
  seam: (name) => seamsByName.get(name),
});

/**
 * **A directive wired AFTER boot activates the markup already on the page.**
 *
 * This is a deliberate divergence from the old engine, toward correctness. There, a late wire
 * activates nothing: the loader path queues waiting elements and replays them when a pack resolves
 * (the engine's `discover` and its `asked` queue), but that path exists ONLY when a loader chain is wired. With no autoloader —
 * `import('@verajs/motion/host').then((m) => wireDirectives([m.motion]))`, an ordinary code-split page
 * doing what the docs teach — the name lands in `asked` as refused and every element already in the
 * markup stays permanently inert.
 *
 * `querySelectorAll` rather than a walk: the platform matches the exact attribute natively, so a
 * name nothing carries costs one selector per root and finds nothing. No bookkeeping is kept, so
 * this adds no retention of its own.
 */
const activateLate = (names: readonly string[]): void => {
  if (!booted) return;
  walk(names, (element, name, directive) => {
    if (status(element) === ALLOWED) start(element, name, directive);
  });
};

/**
 * Every element carrying one of `names`, in every live root, handed to `act`.
 *
 * `activateLate` and `sweep` are the same roots x names x `querySelectorAll` triple loop with
 * opposite predicates — one starting what became eligible, one stopping what stopped being. Written
 * twice they drifted apart in the obvious way: only one of them skipped names nothing had wired.
 *
 * `querySelectorAll` cannot express "no marked ancestor", so eligibility is checked PER HIT, and
 * only for elements that actually carry the name rather than for the whole tree.
 */
const walk = (
  names: Iterable<string>,
  act: (element: Element, name: string, directive: KernelDirective) => void
): void => {
  for (const root of roots) {
    for (const name of names) {
      const directive = wired.get(name);
      if (!directive) continue;
      const sought = `[${PREFIX}${name}]`;
      for (const element of typeOf.call(root) === 9 ? allOf.call(root, sought) : root.querySelectorAll(sought)) {
        act(element, name, directive);
      }
    }
  }
};

/**
 * Development: core says once that nobody answers a `data-vd-` attribute (`unwired-directives`), and the two share no runtime. What is
 * answered here is claimed by its whole name: a page with one pack and another's attribute is still told, since an unknown name does nothing.
 * The engine claims the prefix, and names the unknown itself; so does a loader, which any name is offered to.
 */
const claim = (attribute: string): void => {
  if (!__DEV__) return;
  const key = Symbol.for('vera.claims');
  const g = globalThis as Record<symbol, unknown>;
  ((g[key] ??= new Set<string>()) as Set<string>).add(attribute);
};

/**
 * **A name is one-holder, exactly as a seam is.**
 *
 * Two packs claiming `data-vd-foo` is a mistake, and the kernel picking a winner would be guessing
 * at an intent nobody expressed — the same reasoning `contribute` gives for `seam-taken`, applied to
 * the other registry in this file. So the INCUMBENT keeps the name and the latecomer is refused.
 *
 * **The refusal holds in production**, where the old rule did its damage: a dev-only warning meant
 * the later directive silently replaced the earlier one on a real page, and the symptom was the
 * FIRST pack's directive quietly not running — a name it had every reason to believe it held.
 * First-wins is also the only order that is safe mid-flight: by the time a duplicate arrives the
 * incumbent may have live instances all over the page, built by a descriptor this call would drop.
 *
 * **Re-wiring the SAME descriptor is a no-op, not a collision.** `wire([motion])` twice — two
 * modules that each wire the pack they depend on — is ordinary, correct, and must stay silent;
 * only a DIFFERENT descriptor reaching for a held name is the mistake worth reporting.
 *
 * It refuses rather than throws because every other rejection in this loop does: `usable()` reports
 * a malformed descriptor and moves on, so a throw here would be the one wiring failure that also
 * abandons the directives listed after it — punishing the innocent siblings in the same array.
 *
 * Reported BARE, like `seam-taken`: the collision is between two `name:` fields, which is what the
 * author greps for, and a reporter that wants the attribute form can prefix it. Worth 5 B.
 */
const register = (d: KernelDirective): void => {
  const held = wired.get(d.name);
  if (held) {
    if (held !== d) sink(null, 'kernel-name-taken', [d.name]);
    return;
  }
  wired.set(d.name, d);
  if (__DEV__) claim(PREFIX + d.name);
  attrsDirty = true;
};

/* ── activation ───────────────────────────────────────────────────────────────────────────── */

/** The instance held for an `init` that returned nothing: shared and frozen, so holding it allocates nothing. */
const NONE: KernelInstance = Object.freeze({});

/**
 * **`rebuild` separates an ATTRIBUTE edit from an element merely being encountered again.**
 *
 * Only the attribute path rebuilds. Everything else — the initial scan, an added subtree, late
 * activation — skips a name the element already holds a live instance for, which is the old engine's
 * rule (`activateDirective` in `engine.ts`, *"already live — attribute changes come through deactivate first"*).
 *
 * Two things were wrong without it, and the second is a parity break that predates the kernel:
 *
 *   - **A MOVE is not a re-insertion.** Relocating a connected element produces a childList record,
 *     and rebuilding on it tore down a working directive and built it again — measured
 *     `["destroy","init x"]` where the old engine gives `[]`. Any listener, timer or observer the
 *     directive owned was discarded and recreated for a node that never left the page.
 *   - **Markup added and a directive wired in the SAME task** activated twice: `activateLate` runs
 *     synchronously, then the pending childList record arrives and rebuilt it —
 *     `["init","destroy","init"]`.
 *
 * **One case is deliberately left rebuilding**: an attribute EDIT in the same task as a late wire
 * rebuilds once more at the same value. That is exactly what the old engine does for any same-value
 * `setAttribute`, so it is parity rather than a remaining defect.
 */
const start = (element: Element, name: string, directive: KernelDirective, rebuild?: boolean): void => {
  let byName = live.get(element);
  if (!byName) live.set(element, (byName = new Map()));
  if (!rebuild && byName.has(name)) return;
  /** A throwing destroy on REBUILD must not abort the batch either — the same reason as `init`. */
  destroy(byName.get(name), name);
  const value = valueOf.call(element, PREFIX + name) ?? '';
  /**
   * **One directive's throw must not stop the others**, on this element or on the rest of the tree.
   * Without this a single bad `init` leaves the remainder of a page unactivated, and the symptom —
   * "everything below this element is dead" — points nowhere near the cause.
   */
  let instance: KernelInstance | void = undefined;
  try {
    instance = directive.init(element, value);
  } catch (error) {
    sink(element, 'directive-threw', [__DEV__ ? `${name}: ${quoted(String((error as Error)?.message ?? error))}` : name]);
  }
  /**
   * **Held even when `init` returns nothing, or throws.** Most directives set something up and return undefined. Left
   * unrecorded, every later walk over the element (a move, an ancestor moved, a trust or unmark above it) ran `init`
   * again: two listeners, two observers, and a directive that moves its own element looped through the observer
   * forever. A throw is held too, and that also drops the instance a throwing rebuild had already destroyed, which
   * was otherwise destroyed a second time on teardown. An attribute edit and a teardown still run `init` again.
   */
  byName.set(name, instance || NONE);
};

/** Tear one instance down. Isolated, so a throwing destroy costs its own directive and nothing else. */
const destroy = (instance: KernelInstance | undefined, name: string): void => {
  try {
    instance?.destroy?.();
  } catch (error) {
    sink(null, 'teardown-threw', [__DEV__ ? `${name}: ${quoted(String((error as Error)?.message ?? error))}` : name]);
  }
};

const stop = (element: Element, name?: string): void => {
  const byName = live.get(element);
  if (!byName) return;
  if (name === undefined) {
    for (const [held, instance] of byName) destroy(instance, held);
    live.delete(element);
    return;
  }
  destroy(byName.get(name), name);
  byName.delete(name);
};

/**
 * **A SNAPSHOT of the children, because the walk runs user code.**
 *
 * `node.children` is a LIVE `HTMLCollection`: a directive's `init` or `destroy` that adds or removes
 * a sibling — its own cleanup, entirely legal — mutates the collection mid-iteration and the loop
 * skips the next element. Measured: three siblings where the first one's `destroy` removes the
 * second gave `["destroy one", "destroy three"]` on teardown. `two` never tore down, so its
 * listeners and timers survived on a detached node — the exact leak the nested-root release exists
 * to prevent, reached from a directive behaving correctly.
 *
 * Every walk below runs a directive callback, so every walk takes a copy first.
 */
const kids = (node: Element): readonly Element[] => [...childrenOf.call(node)];
/** The same of a root: a document's one child, or a shadow root's own, which nothing named in it can stand in for. */
const tops = (root: KernelRoot): readonly Element[] => {
  if (typeOf.call(root) !== 9) return [...root.children];
  const top = topOf.call(root);
  return top === null ? [] : [top];
};

/**
 * A component's own tree, open or closed.
 *
 * `shadowRoot` is null for a CLOSED root, so vera's own components are reached through core's
 * sigiled render root, `_$r$`, the same read the engine makes. A sigiled name is outside this
 * package's mangle pattern (`/^_[a-z]/`), and it is read quoted, as the engine reads it.
 */
const nestedRoot = (node: Element): ShadowRoot | undefined => {
  const root = node.shadowRoot ?? (node as unknown as Record<string, ShadowRoot | undefined>)['_$r$'];
  /** A form's field of either name is no root (`own-reads.ts`). */
  return root?.nodeType === 11 ? root : undefined;
};

/**
 * **A child's state from its parent's: exactly what `status()` reads, without walking the ancestors again.**
 *
 * `status()` walks to the root, and calling it on every element of a walk cost the sum of their depths: a directive
 * element under a chain of d plain wrappers paid ~d²/2 ancestor checks (measured, Chromium, medians of 20: 100 elements
 * under 16 wrappers took the kernel 3.79 ms to activate against the engine's 1.80). The parent has already been placed, so only the child's own marks can
 * change the answer: its `data-vd-untrusted` refuses it, and in strict mode being trusted lets a waiting subtree run.
 */
const inherit = (node: Element, parent: 0 | 1 | 2): 0 | 1 | 2 =>
  has.call(node, UNTRUSTED) ? REFUSED : parent === WAITING && trusted.has(node) ? ALLOWED : parent;

/**
 * Activate a subtree whose top is in `state` (an entry point passes `status(node)`; the walk passes `inherit`).
 *
 * - **REFUSED skips the whole subtree**, which is the point AND the performance win: nothing under a mark activates,
 *   no descendant is visited, and no nested shadow root is observed, "however they're nested". Nothing there can be
 *   live either, because gaining a mark tears down at once, and a live subtree MOVED under one is torn down where it
 *   arrives (`enter`).
 * - **WAITING stops the element and keeps walking.** A trusted node further down is allowed and must run (a node
 *   trusted before the first wire was never reached when the walk stopped here), and a waiting element moved in from
 *   a trusted region must stop. Its nested roots stay observed, so a later `trust()` can end the wait.
 * - **ALLOWED activates.**
 */
const scan = (node: Element, state: 0 | 1 | 2): void => {
  if (state === REFUSED) return;
  if (state === WAITING) {
    stop(node);
    descend(node, WAITING);
    return;
  }
  /**
   * **COLLECT, SORT, THEN START — parity with the old engine (`activateElement` in `engine.ts`), and the reason is
   * correctness rather than tidiness.** Walking `getAttributeNames()` straight through activates in
   * the order the AUTHOR typed the attributes, which is not an order at all: the same two directives
   * on the same element run in whichever sequence the markup happened to spell them.
   *
   * The engine sorts because its core invariant needs it — *"`state` (10) must exist before
   * reflections read it"* — over a real vocabulary: state 10, query 15/16, motion-group 20, split
   * and the engine's own 40, motion and interactions 45, interactions 70. **The ordering is
   * CROSS-PACK by construction** (`split` must precede `motion`, and they ship separately), so no
   * host layer above the kernel can supply it, and the engine cannot be composed onto a kernel without it.
   *
   * **Measured against the alternative rather than assumed.** Iterating the WIRED names in priority
   * order and asking each element `hasAttribute` costs one byte less (1856 against 1857) and is
   * 2.3x slower at 24 wired names — because it pays O(wired) per element instead of O(attributes),
   * and it cannot even replace this walk: the loader miss hook reports names NOBODY wired, which a
   * loop over wired names cannot see. It needs both loops. This one is flat against the baseline at
   * every breadth measured (2, 8, 24 wired names, 5000 nodes / 50 roots).
   */
  if (hasAny.call(node)) activateOwn(node);
  descend(node, ALLOWED);
};

/**
 * An element's own directives, in priority order. A bare element (no attributes at all, most of a real page's
 * wrappers) never reaches it: `scan` asks `hasAttributes()` first, which allocates nothing, where `getAttributeNames()`
 * and `found` allocated two arrays per element (measured, Chromium: 100 directive elements under 16 bare wrappers each
 * activated 17.6% faster with the check, against an A/A spread of 3.7%).
 */
const activateOwn = (node: Element): void => {
  const found: Array<{ name: string; directive: KernelDirective }> = [];
  for (const attribute of namesOf.call(node)) {
    const name = nameOf(attribute);
    if (name === null || name === 'untrusted') continue;
    const directive = wired.get(name);
    if (directive) found.push({ name, directive });
    else miss(name, found);
  }
  /** One match is the common case and needs no sort — the guard is the whole optimization. */
  if (found.length > 1) found.sort((a, b) => (a.directive.priority ?? 50) - (b.directive.priority ?? 50));
  for (const { name, directive } of found) start(node, name, directive);
};

/**
 * The walk below an element in `state`: its own shadow tree first, then its children, each child placed by `inherit`.
 *
 * A component's own tree is a separate root, reached open or closed through `nestedRoot`. It is WALKED every time,
 * not only when first observed: a host first reached while waiting has its root observed already, and when the host
 * later becomes allowed (trusted, or moved into a trusted region), the walk has to carry that change into the root.
 * Stopping at "already observed" left the root's content off; the status fuzz found it.
 *
 * **The root itself can be trusted** (a component trusts `this.shadowRoot`), so a waiting walk is allowed from it
 * down, as `status()` reads it. Passing the host's state straight to the root's children stopped a trusted root's
 * content whenever a walk, not `trust()` itself, reached it: trust given before the first wire, or before the host was
 * inserted.
 */
const descend = (node: Element, state: 0 | 1 | 2): void => {
  const root = nestedRoot(node);
  if (root) {
    watch(root);
    const inner = state === WAITING && trusted.has(root) ? ALLOWED : state;
    for (const child of tops(root)) scan(child, inherit(child, inner));
  }
  /**
   * **One child needs no copy.** The copy exists because a directive's callback can remove the NEXT child, and a live
   * walk would then skip what follows it. With at most one child there is no next to lose: the walk ends after it, and
   * a sibling a callback inserts arrives through the observer like any insertion. Most wrappers have exactly one child
   * (measured, Chromium: the same deep page activated 15% faster without the copy, against an A/A spread of 3.7%).
   */
  const only = firstOf.call(node);
  if (only === lastOf.call(node)) {
    if (only) scan(only, inherit(only, state));
  } else for (const child of kids(node)) scan(child, inherit(child, state));
};

/**
 * **Tearing down a subtree RELEASES the roots inside it, or the kernel leaks every shadow root a
 * page ever removed.**
 *
 * `scan` observes a nested shadow root when it walks into its host, and `roots` is a real `Set` —
 * the one collection here that is not weak, because the filter has to be widened across every live
 * root and a `WeakSet` cannot be walked. So the symmetry matters: without this, removing a component
 * strands its root in that Set forever, holding the detached ShadowRoot, its observer and every
 * element under it. `watched` being a WeakMap does not help, since `roots` is what keeps the key
 * alive.
 *
 * A subtree merely WAITING for trust is not torn down: `scan`'s WAITING branch stops its elements
 * and keeps its roots observed, because releasing there made `trust(this.shadowRoot)`, the
 * documented correct call, inert once the root was no longer observed.
 */
const teardown = (node: Element): void => {
  stop(node);
  /** A closed root too, through `nestedRoot`: a component's root left observed would leak. */
  const nested = nestedRoot(node);
  if (nested) deactivateRoot(nested);
  for (const child of kids(node)) teardown(child);
};

/**
 * A subtree that arrived somewhere, placed by the full rule once at its top: torn down if REFUSED (it may arrive
 * live, MOVED from an allowed region: the move guard does not rebuild an element it has seen, so a plain skip would
 * leave a directive running inside the untrusted region), otherwise walked in its state.
 */
const enter = (node: Element): void => {
  const state = status(node);
  if (state === REFUSED) teardown(node);
  else scan(node, state);
};

/** Whether a tree some observer watches holds the node. */
const served = (node: Element): boolean => watched.has(rootOf.call(node) as KernelRoot);

/**
 * **Every root's records, through ONE function.** Hoisted out of `observeRoot` so a shadow root costs an observer
 * and no closure of its own: the callback reads only module state, so one function serves every root.
 */
const onRecords = (records: MutationRecord[]): void => {
  /**
   * **Whether something this batch names went to a document nobody watches (an iframe's).** A record is read after its
   * task, and a change made there after the move is still in this batch: started, it would have no observer to tear it
   * down. Its own removal always comes first in the batch, so only then is each later node's root asked for: a root read
   * for every record cost a value write up to 14% on Chromium. A change made before the move starts once and is torn
   * down by the move's record.
   */
  let astray = false;
  for (const record of records) {
    if (record.type === 'attributes') {
      /**
       * **Marking at runtime prunes; unmarking activates what is now eligible.** "Adding it only
       * switches things off" is false if a directive that was already live survives the marker,
       * so this tears the subtree down — `teardown` also releases any nested roots inside it.
       */
      if (record.attributeName === UNTRUSTED) {
        const marked = record.target as Element;
        if (!isOnPage.call(marked)) continue;
        if (has.call(marked, UNTRUSTED)) teardown(marked);
        else if (!astray || served(marked)) scan(marked, status(marked));
        continue;
      }
      const name = nameOf(record.attributeName!);
      const directive = name === null ? undefined : wired.get(name);
      if (!directive) continue;
      const target = record.target as Element;
      /**
       * **A moved element is not a removed one.** A record's `removedNodes` fires for a node that
       * was merely relocated, so tearing down on the record alone destroys a directive that is
       * still on the page. `isConnected` is the question actually being asked.
       */
      if (!isOnPage.call(target)) continue;
      /**
       * **The ancestor walk belongs here too, not only in `activateLate`.** `scan`'s early return
       * prunes when DESCENDING, but this record arrives straight at an element — so a
       * `setAttribute` on static content already inside a marked region would activate it with
       * nothing above having been consulted.
       */
      if (!has.call(target, record.attributeName!) || (astray && !served(target)) || status(target) !== ALLOWED) stop(target, name!);
      /** The ATTRIBUTE path, and the only caller that rebuilds: the value may have changed and a
       *  directive's state is its own, so the kernel cannot know which part of it is now stale. */
      else start(target, name!, directive, true);
      continue;
    }
    for (const node of record.removedNodes) {
      if (typeOf.call(node) !== 1) continue;
      if (!isOnPage.call(node)) teardown(node as Element);
      /**
       * **A removal of a node that is still connected is a MOVE, and its destination may be watched by nobody.** A
       * shadow root under a marked host is never observed, so a live element moved into one produces this record and
       * no other: left alone, it kept running inside a region the rule refuses. A destination some observer watches
       * delivers its own `addedNodes` record, so only an unwatched one is placed here, by its HOST: torn down if the
       * host is refused, and otherwise the root is observed from now on, which walks the moved node with the rest, or
       * later edits there would go unseen. A root attached after its host was walked is the ordinary case of that. The
       * moved node's OWN mark does not decide it: that refuses the node, not the root it arrived in.
       */
      else {
        const arrived = rootOf.call(node) as ShadowRoot;
        const from = record.target as Node;
        /**
         * **Moved to ANOTHER tree (a shadow root, another document): torn down, and set up again where it arrived.**
         * The move guard skips a name an element already holds, so the walk of the new tree kept the old instances,
         * running against the tree they left. Both trees' records may come in either order: whichever comes first, this
         * one tears the subtree down and enters it where it arrived (the addition, if first, skipped the live names), so
         * each directive is torn down and set up once. The old parent is read only while it is still connected; a parent
         * detached in the same batch names no tree, and the node is left as before. A tree nobody watches is placed by
         * the rule below; one in another document the kernel does not observe gets nothing set up.
         */
        if (isOnPage.call(from) && rootOf.call(from) !== arrived) {
          teardown(node as Element);
          if (watched.has(arrived)) {
            enter(node as Element);
            continue;
          }
        }
        if (watched.has(arrived)) continue;
        /** A document nobody watches (an iframe's) never gets an observer: torn down, even when the old parent left too. */
        if (typeOf.call(arrived) !== 11) {
          astray = true;
          teardown(node as Element);
        } else if (status(arrived.host) === REFUSED) teardown(node as Element);
        else observeRoot(arrived);
      }
    }
    for (const node of record.addedNodes) {
      if (typeOf.call(node) !== 1 || !isOnPage.call(node)) continue;
      /**
       * **Content injected into an ALREADY-MARKED region is the feature's primary threat case** —
       * fetched comments, a third-party widget — and `scan`'s early return cannot see it, because
       * that only fires when the node it is handed carries the marker ITSELF. The walk happens
       * once here, at the top of the added subtree, and the recursion below carries it down.
       *
       * `teardown` rather than a plain skip, because an element MOVED in from an unmarked region
       * arrives already live: the move guard deliberately does not rebuild an element it has seen,
       * so skipping would leave a running directive inside the untrusted region. On a freshly
       * inserted subtree it is a cheap walk that destroys nothing.
       *
       * **Three answers, three actions — and `WAITING` is not "do nothing".**
       *
       * A live element MOVED from a trusted region into an untrusted one keeps running otherwise:
       * the move guard skips a name the element already holds, so nothing re-evaluates it and a
       * directive goes on running where strict mode says it may not. That is the same argument
       * that makes wiring `strict` sweep — a mode which leaves live directives behind is false for
       * exactly the elements already running — arriving by move instead of by switch.
       *
       * So `WAITING` destroys the INSTANCES and keeps the observers: stop running, stay able to
       * start again when `trust()` says so. It keeps walking, too: a trusted node inside a waiting
       * subtree is allowed, and stopping it with its neighbors was wrong.
       */
      if (!astray || served(node as Element)) enter(node as Element);
      else teardown(node as Element);
    }
  }
};

/** Start observing `root`, once: true if it was not observed before. */
const watch = (root: KernelRoot): boolean => {
  if (watched.has(root)) return false;
  const observer = new MutationObserver(onRecords);
  attach(root, observer);
  watched.set(root, observer);
  roots.add(root);
  return true;
};

/**
 * One observer per root.
 *
 * `attributeFilter` is DERIVED (see `attrsFor`) rather than fixed here, and `widen()` re-observes
 * every live root when the wired set grows — so a name wired after activation is still seen.
 */
const observeRoot = (root: KernelRoot): void => {
  /**
   * **A non-root does NOT fail on its own, which is why this check is behavior and not a warning.**
   *
   * `MutationObserver.observe` accepts any Node — measured, and the DOM spec types the parameter as
   * `Node`, so every engine agrees. Passing an Element therefore does not throw: `attach` treats
   * anything that is not a Document as the host and quietly watches THAT ELEMENT'S SUBTREE. It even
   * appears to work, which is the problem — it is not a root, so it has none of the shadow-root
   * traversal or teardown semantics the kernel is built around, and the difference surfaces later as
   * a directive that never tears down.
   *
   * So the refusal runs in BOTH builds; only the sentence is development-only. Guarding the whole
   * thing behind `__DEV__` would make a page inert in development and working-but-wrong in
   * production — and every suite runs against both builds, so a test of this path would have had to
   * disagree with itself.
   *
   * The page's own document needs no question, and something named in it could answer (`own-reads.ts`).
   */
  const type = root === document ? 9 : (root as Node | null)?.nodeType;
  if (type !== 9 && type !== 11) {
    if (__DEV__) {
      console.error(diagnostic('directives', 'kernel', 'kernel-observe-not-root', PROSE['kernel-observe-not-root']!(describe(root))));
    }
    return;
  }
  if (!watch(root)) return;
  /**
   * A shadow root's CHILDREN, never its host: the host lives in the light tree and was already
   * walked there, while the CONTENT — the thing this root exists for — would be skipped entirely.
   * Measured in the probe: every automatic shadow case missed, and only an explicit observe worked.
   */
  for (const child of tops(root)) scan(child, status(child));
};

/**
 * **The symmetric half of `observe`, and it TEARS DOWN rather than merely stopping watching.**
 *
 * The old engine's note on its own `deactivate` is the reason this is not a `disconnect`: it once
 * only forgot the root, which reads as "deactivate" and is not — every interval kept ticking and
 * every listener stayed attached. A directive's `destroy` is the only thing that knows how to undo
 * what its `init` did, so every live instance in the tree gets it.
 *
 * Idempotent, and silent on a root that was never observed: `roots.delete` answers that question and
 * the early return makes a double call free rather than a second teardown pass.
 *
 * Nested roots go with it, through `teardown` — a component removed from the page must not leave its
 * shadow root in `roots`.
 */
const deactivateRoot = (root: KernelRoot): void => {
  if (!roots.delete(root)) return;
  watched.get(root)?.disconnect();
  watched.delete(root);
  for (const child of tops(root)) teardown(child);
};

/* ── boot ─────────────────────────────────────────────────────────────────────────────────── */

let booted = false;
const boot = (): void => {
  if (booted) return;
  /** Never under the SSR shim — the server renders once and flattens (the slots precedent, ported
   *  from the old engine, which refuses here for the same reason). */
  if (typeof document === 'undefined' || (globalThis as { _$ssr$?: boolean })._$ssr$) return;
  booted = true;
  const go = (): void => observeRoot(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true });
  else go();
};

/* ── api misuse, development only ─────────────────────────────────────────────────────────── */

/**
 * **What the caller actually typed, said back to them, in `__DEV__` only.**
 *
 * These are not refusals of AUTHORED markup — the `report` sink covers that. They are mistakes in
 * the call itself, and they need a different voice: a bad attribute value names the element, while
 * `wireDirectives(motion())` where the author meant `wireDirectives(motion)` names neither an element
 * nor an attribute and would otherwise fail as `undefined is not a function` several frames away
 * from the line that is wrong.
 *
 * **Every branch sits behind `__DEV__` at the CALL SITE**, not inside the helper: a guard inside
 * would leave every caller's template literal in the production bundle (the same measurement that
 * shaped the `sink` above).
 *
 * `console.error`, not `throw`. One malformed entry in `wireDirectives([a, bad, c])` must not stop
 * `c` from wiring — the same rule the engine follows for a malformed property among good ones — so
 * the item is skipped and named, and everything else still works.
 */
const describe = (value: unknown): string => (
  value === null ? 'null'
    : Array.isArray(value) ? 'an array'
      : typeof value === 'object' ? 'an object'
        : typeof value);

/**
 * **THE TEST RUNS IN BOTH BUILDS; only the SENTENCE is development-only.**
 *
 * The skip is behavior, not diagnostics. Its promise — one malformed entry in
 * `wireDirectives([a, bad, c])` does not stop `c` — is either true everywhere or it is a lie in the
 * build that ships: with the whole call behind `__DEV__`, production would register `bad` and throw
 * `undefined is not a function` at the first element, exactly where the doc says `c` still wires.
 * The structural test is three `typeof`s; the prose is what costs bytes, and that is what folds.
 */
const usable = (d: unknown): boolean => {
  if (typeof d === 'function') return true;
  const directive = d as Partial<KernelDirective> | null;
  const named = typeof directive?.name === 'string' && directive.name !== '';
  if (named && typeof directive?.init === 'function') return true;
  if (__DEV__) {
    if (d === null || typeof d !== 'object') {
      console.error(diagnostic('directives', 'kernel', 'kernel-wire-not-wirable', PROSE['kernel-wire-not-wirable']!(describe(d))));
    } else if (!named) {
      console.error(diagnostic('directives', 'kernel', 'kernel-wire-no-name', PROSE['kernel-wire-no-name']!(describe(directive?.name))));
    } else {
      console.error(diagnostic('directives', 'kernel', 'kernel-wire-no-init', PROSE['kernel-wire-no-init']!(String(directive?.name), describe(directive?.init))));
    }
  }
  return false;
};

/* ── the public verb ──────────────────────────────────────────────────────────────────────── */

/**
 * Registers directives and connectors, and activates them over the document.
 *
 * A FUNCTION is a connector and receives the seams; anything else is a directive. That is the same
 * discriminator the engine's own `wireDirectives` uses, and it is why a `dual` pack can be wired
 * bare or called — see CLAUDE.md's wireable rule.
 */
const wire = (item: KernelWirable): void => {
  if (__DEV__) {
    reportTwice();
    claim(UNTRUSTED);
  }
  /**
   * **Booted, not "something wired", decides whether this wire activates late.** Before the first boot, `boot()` below
   * walks the page with everything wired; after it, only late activation reaches the markup. A first wire that
   * registers nothing (`strict`, a connector contributing only a seam, a bridged pack waiting for its engine layer) still
   * boots, and reading an empty registry as "not booted" left the next wire's directives off every element already on
   * the page.
   */
  const before = booted ? new Set(wired.keys()) : null;
  for (const d of (Array.isArray(item) ? item : [item]) as ReadonlyArray<KernelDirective | KernelConnector>) {
    if (!usable(d)) continue;
    if (typeof d === 'function') d(seams());
    else register(d);
  }
  /** ONCE per call, not once per directive: `wireDirectives([a, b, c])` would otherwise disconnect
   *  and re-observe every live root three times for one widening. */
  widen();
  boot();
  /** After `boot`, so the first wire activates through the normal path and only a LATE one takes
   *  the selector route. Names added by a connector's `directive` seam are included. */
  if (before) activateLate([...wired.keys()].filter((name) => !before.has(name)));
};

/* ── strict mode and trust ────────────────────────────────────────────────────────────────── */

/**
 * Walk every live root and stop whatever is no longer allowed to run.
 *
 * Needed because `strict` can be wired at any time: a mode that left already-running directives
 * alone would be false for exactly the elements that were quickest off the mark. `live` is a
 * WeakMap and cannot be walked, so the sweep asks the DOM for the elements that carry each wired
 * name — the same shape `activateLate` uses in the other direction.
 */
const sweep = (): void => {
  walk(wired.keys(), (element, name) => {
    if (status(element) !== ALLOWED) stop(element, name);
  });
};

/**
 * **Turn on strict mode: nothing activates unless it sits inside a trusted subtree.**
 *
 * One-way and callable at any time. Switching it on tears down what has become ineligible — see
 * `sweep` — because the alternative is a "strict" page still running the directives that happened
 * to start first.
 *
 * `data-vd-untrusted` still wins inside a trusted region: the marker is a refusal, and trust is a
 * permission, so they are not symmetrical and a permission cannot overrule a refusal.
 *
 * **ONE-WAY, and the wired shape is what makes that unsayable rather than merely refused.** As
 * `strictMode(false)` it took an argument it had to ignore, so the honest thing was to report the
 * misuse — a diagnostic explaining why a call did not do what it looked like. As `wire([strict])`
 * there is nowhere to put the `false`, so the question never arises and the diagnostic is gone. The
 * cheapest guard is the one the grammar makes impossible to need.
 *
 * It is handed the seams, like any connector, and ignores them.
 */
const enterStrict = (): void => {
  if (hardened) return;
  hardened = true;
  sweep();
};

/**
 * **Trust a subtree**, so its content may activate once strict mode is on.
 *
 * **`trust(this)` is the trap, and it is a real one**: an element's LIGHT DOM children are inside
 * it, and that is exactly where slotted user content lives — so trusting the host trusts whatever a
 * caller slotted in. A component trusts `this.shadowRoot`, which is its own markup and nobody
 * else's. Tested, not merely documented.
 *
 * Accepts a shadow root as well as an element for that reason, and an array so a component can
 * trust several at once.
 *
 * Called after boot, it activates that subtree through the ordinary scan — the content is already
 * on the page and has simply been ineligible until now. Called before, it only records the node: the first wire's
 * walk carries a waiting state down to it and activates it there.
 *
 * **A node that is not on the page only records the trust, too, and activates when it is inserted** (Brian,
 * 2026-11-30). Activating it detached would start directives on markup nobody can see, and nothing would ever stop
 * them if it were dropped instead of inserted: only a removal from a watched root tears down. Its insertion is an
 * observed record like any other, and the walk that handles it reads the trust recorded here.
 */
const trustNodes = (target: Element | ShadowRoot | ReadonlyArray<Element | ShadowRoot>): void => {
  for (const node of (Array.isArray(target) ? target : [target]) as ReadonlyArray<Element | ShadowRoot>) {
    trusted.add(node);
    if (!booted || !isOnPage.call(node)) continue;
    /** A shadow root has no attributes of its own, so its CHILDREN are where scanning starts. */
    if (typeOf.call(node) === 1) scan(node as Element, status(node as Element));
    else for (const child of tops(node as ShadowRoot)) scan(child, status(child));
  }
};

/* ── one kernel per page, by construction ─────────────────────────────────────────────────── */

/**
 * **ONE KERNEL PER PAGE because a pack never contains one** (Brian, 2026-11-29: "one kernel by design").
 *
 * A pack imports nothing from the kernel: it is a directive or a connector, and the kernel hands it
 * its seams when the page wires it (`wireDirectives([intersection, presets])`). So the page imports the
 * kernel once, and a browser evaluates an ES module once per URL per page, a bundler once per build:
 * there is one registry, one set of `roots` and one seam registry, which is what makes the contributed
 * seams safe (`KernelSeams`). This module IS the instance; no global names it, and core is not needed.
 *
 * Two kernels can still meet through a setup mistake (a one-tag standalone plus the modular files,
 * or two npm copies). They do not share state, so a directive wired into one is invisible to the
 * other. That is said in development by one event on the document: each kernel answers the next
 * one's question, so the later kernel learns it is not alone. Production carries none of it.
 */
type KernelQuestion = { answered: boolean; peers?: Array<() => string> };
let question: KernelQuestion | null = null;
if (__DEV__ && typeof document !== 'undefined' && !(globalThis as { _$ssr$?: boolean })._$ssr$) {
  const asked = new CustomEvent<KernelQuestion>('vera-kernel', { detail: { answered: false, peers: [] } });
  document.dispatchEvent(asked);
  question = asked.detail;
  document.addEventListener('vera-kernel', (event) => {
    const detail = (event as CustomEvent<KernelQuestion>).detail;
    detail.answered = true;
    detail.peers?.push(() => NS);
  });
}

/**
 * **Said at the first wiring, not on load**, because only then is each copy's namespace known: two kernels in
 * DIFFERENT namespaces read different attributes and never meet, so only a kernel in the same namespace is reported.
 * A kernel from before namespaces answers without saying its namespace, and is taken as the default one.
 */
const reportTwice = (): void => {
  const asked = question;
  question = null;
  if (asked?.answered && (asked.peers?.length ? asked.peers.some((ns) => ns() === NS) : NS === '')) {
    console.warn(diagnostic('directives', 'kernel', 'kernel-twice', PROSE['kernel-twice']!()));
  }
};

/**
 * Register directives and connectors, and activate them over the document.
 *
 * A function is a CONNECTOR and receives the seams; anything else is a directive. Wiring a name
 * after boot activates the markup already on the page. See `wire` for the full note.
 */
export const wireDirectives: (item: KernelWirable) => void = wire;

/**
 * **Read this copy's attributes as `data-<name>-vd-*` instead of `data-vd-*`** — for a widget that bundles its own
 * kernel onto a page that may run another: the two never read each other's attributes. Call it before wiring; a late
 * call, or a name that is not lowercase letters, digits and inner dashes, is refused (said in development), because
 * elements already running under one prefix cannot move to another; so is a name with a `vd` segment (`vd`, `x-vd`,
 * `a-vd-b`), whose prefix would start another kernel's (see `PREFIX`). `data-vd-untrusted` is never namespaced.
 */
export const namespace = (name: string): void => {
  if (wired.size || !/^(?!(.*-)?vd\b)[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) {
    if (__DEV__) console.warn(diagnostic('directives', 'namespace', 'kernel-namespace-refused', PROSE['kernel-namespace-refused']!(name)));
    return;
  }
  NS = name;
  PREFIX = `data-${name}-vd-`;
  attrsDirty = true;
};

/** Whether this copy runs `data-vd-<name>`. Not public: `core-entry.ts` answers the engine with it. */
export const holds = (name: string): boolean => !NS && wired.has(name);

/**
 * Watch a Document or ShadowRoot, activating what is in it now and what arrives later.
 *
 * A component calls this for its own root. Anything that is not a root is refused in BOTH builds —
 * see `observeRoot`, which records why that refusal is behavior rather than a warning.
 *
 * **This is also how a SECOND REALM is reached.** Booting observes the module-global `document`
 * only, so a portaled window or an iframe — which has its own `document` — is watched by calling
 * this with it. Nothing detects one automatically.
 */
export const observe: (root: KernelRoot) => void = observeRoot;

/**
 * Stop watching a root and TEAR DOWN everything in it — not merely unwatch.
 *
 * Idempotent, and silent for a root never observed. See `deactivateRoot` for why tearing down is the
 * only correct reading of the verb.
 */
export const deactivate: (root: KernelRoot) => void = deactivateRoot;

/**
 * Turn strict mode on: nothing activates unless it sits inside a trusted subtree.
 *
 * **Wired, not called** — `wireDirectives([strict])`. It is a connector like any other: `wire` hands
 * every function the seams, and this one ignores them. One-way, so wiring it twice is a no-op, and
 * switching it on tears down what has become ineligible. With one kernel per page it hardens THE
 * page's kernel, the only one whose flag the document's activation reads.
 */
export const strict: () => void = enterStrict;

/**
 * Trust a subtree, so its content may activate once strict mode is on.
 *
 * Accepts an element, a shadow root, or an array. **`trust(this)` also trusts light-DOM children,
 * where slotted user content lives — a component trusts `this.shadowRoot`.** See `trustNodes`.
 */
export const trust: (target: Element | ShadowRoot | ReadonlyArray<Element | ShadowRoot>) => void = trustNodes;
