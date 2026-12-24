/**
 * **`@verajs/renderer/hydration` — adopt server-rendered DOM.** `wire([renderer, hydration])`.
 *
 * One renderer: this module plugs into it through the hand-off the renderer sets at `connect` (`$H` — a separately
 * bundled module cannot import the renderer's internals, and production mangles their names), and asks to be told of
 * every container's FIRST render that finds children already there. It adopts them as the server's output of the same
 * template: node identity kept, listeners attached, updates mutating the adopted nodes. Server HTML carries no framework
 * comments; the client puts in the anchors it needs.
 *
 * **Queue, then run.** ONE walk matches the container — statics byte for byte, element names, text boundaries, nested
 * templates and lists — doing only what runs no user code as it goes: splitting text and putting in the renderer's
 * comment anchors. Everything that runs user code — a binding's commit (a setter, a listener, an attribute write a
 * component observes), an instance hook, an applier, a `'value'` handler, a node placed into the page — is QUEUED, in
 * walk order, which is client order. Only when the whole container matches does the queue run. So a container that does
 * not match is rendered fresh with NOTHING of the client's run against the server's nodes: no setter, no `create`, no
 * ref, no listener, no applier. Two notes: each text value is converted once, during the walk, as a client render
 * converts it (an object's `toString` is the one user code that runs before the decision); and a user's own
 * MutationObserver on a container that then mismatches sees text splits and comments put in, then the clear. (The one
 * exception is the platform's: a server custom element already defined upgrades on parse and runs its own setup before
 * any hydration starts — `tests/hydration-walk.test.mjs` pins it.)
 *
 * User code that THROWS while the queue runs leaves the container partly committed — exactly as a client render that
 * throws midway does; it is the render's error, not a hydration one.
 *
 * **The renderer's commit never asks "am I hydrating?".** Where the server's attribute already says what the client
 * would write, the walk SEEDS the binding's committed value and calls the base commit — which runs every sink check as
 * always (a `javascript:` URL is refused and removed exactly as on a fresh render) and then skips the write on its own
 * `value === committed` fast path. Form state is recorded, never written: the server's default, and anything the user
 * typed before the script arrived, stand.
 *
 * A mismatch — or a renderer speaking another hand-off protocol — never breaks the page: the container renders fresh,
 * and the console says so once per cause.
 */
import { CONTENT_PROPERTY, closedRawText, diagnostic } from '@verajs/shared-utils';
import { isPersonState } from './person-state.js';
/** Development only — behind `__DEV__` at every use, so production drops the table whole. */
import { PROSE } from './hydration-diagnostics.js';
import {
  ADOPT,
  ATTR,
  BOOLEAN,
  EVENT,
  IGNORED,
  LIST,
  LIVE,
  NODE,
  PROPERTY,
  RAW_ENCODED,
  RAW_JSON,
  RAW_STYLE,
  REF,
  SELECT,
  SELECT_INDEX,
  SELECT_REF,
  SOLE,
  TEMPLATE,
  TEXT,
  HANDOFF_ADOPTER,
  HANDOFF_CHILD_PART,
  HANDOFF_COMMIT,
  HANDOFF_COMMIT_AS,
  HANDOFF_GET_TEMPLATE,
  HANDOFF_HOOK_UP,
  HANDOFF_INSTANCE,
  HANDOFF_PROTOCOL,
  HANDOFF_REMOVAL_WORK,
  PROTOCOL,
  HANDOFF_RESOLVE,
  HANDOFF_ROOTS,
  HANDOFF_SLOT,
  HANDOFF_TO_TEXT,
  HANDOFF_UNSET,
  HANDOFF_UPGRADED,
} from './kinds.js';
import type { ChildPart, Instance, Item, KeyedResult, Slot, Template } from './renderer.js';
import type { HydrateSlots, HydrationCursor, ServedHost, TemplateResult } from './types.js';

/** What the renderer hands over (`renderer.ts`, `connect`), by the `HANDOFF_*` positions in `kinds.ts`. */
type Handoff = [
  protocol: number,
  adopter: (adopt: (result: unknown, container: Node) => boolean) => void,
  getTemplate: (result: TemplateResult) => Template,
  ChildPart: new (start: Comment | null, end: Node | null) => ChildPart,
  Instance: new (template: Template, strings: TemplateStringsArray, root: Node, bindings: unknown[]) => Instance,
  Slot: new (element: Element) => Slot,
  unset: object,
  upgraded: object,
  commit: (template: Template, bindings: unknown[], i: number, kind: number, values: unknown[]) => void,
  commitAs: (root: Node | null, part: ChildPart, value: unknown, home?: Node | null) => void,
  hookUp: (instance: Instance, root: Node | readonly Element[], adopted: boolean) => void,
  resolve: (template: Template, parent: Node) => Template,
  roots: { set(node: Node, part: ChildPart): void },
  toText: (value: unknown) => string,
  removalWork: () => void,
];
/**
 * **Light-DOM slots' seam** (`@verajs/renderer/slots` installs it, off-chain like `_$done$`): its own `capture`, stamped
 * with this package's seam protocol — a served host's light children, in light order, captured where the server put
 * them, the server's carrier as their holding. Everything about the SERVER's format is read here; slots knows none of it.
 */
type Registry = {
  get(name: string): unknown[] | undefined;
  $H?: Handoff;
  $t?: Untracked;
  _$hydrateSlots$?: HydrateSlots;
  _$hydrating$?: boolean;
  /** Slots' seam: present when slots is wired — read here only to know that. */
  _$capture$?: unknown;
};
type Untracked = <A extends unknown[], R>(fn: (...args: A) => R, ...args: A) => R;
type Applies = { _$apply$: (element: Element, key: object, run: Untracked, adopting?: boolean) => void };
/**
 * A `'value'` handler: `true` claims the value (it commits into the emptied part; the server span goes). During hydration
 * a THIRD argument is passed — the part as the base adopted it — and a handler may return `ADOPTED` (2) to keep those
 * nodes, taking ownership of what was adopted. **The third argument is OPTIONAL and absent = build** (2026-10-22): an
 * older handler ignores it and claims as before; a newer handler under an older base, which passes two, builds.
 */
type ValueHandler = (part: object, value: unknown, adopted?: object) => boolean | number | void;
/** What a handler returns to keep the adopted nodes instead of claiming (`claimed`). */
const ADOPTED = 2;

let H: Handoff;
let registry: Registry;
/** The piece, read per adoption (it may be wired after this module); the served host being adopted, else `null`. */
let piece: HydrateSlots | undefined;
let served: ServedHost | null = null;
/**
 * Walking a FILLED slot's element: a detached copy of the canonical one, as the client keeps it — the server never wrote
 * it, so its fallback's values are committed fresh into the copy rather than claimed (see `fresh*`).
 */
let fresh = false;
let untracked: Untracked;

/* ── the warning: the only signal a fallback gives, once per cause ───────────────────────────────── */

/**
 * Said once per KIND of cause per hydration pass, in every build — keyed by the kind (`text`, `element`…), not the
 * detail: a page of 500 containers that each differ in their text says it once, naming the first. The record clears at
 * the next microtask, so a later pass that meets the kind again says it. Not `warnOnce` (Brian's ruling, 2026-11-12): that memory
 * is once per page and never forgets, and this one is once per PASS.
 */
const causesThisPass = new Set<string>();
const warn = (cause: string, message: string, container?: Node) => {
  if (causesThisPass.has(cause)) return;
  if (causesThisPass.size === 0) queueMicrotask(() => causesThisPass.clear());
  causesThisPass.add(cause);
  /** The container itself rides along: a live element in devtools — hover to highlight it, click to reveal it. */
  if (container === undefined) console.warn(message);
  else console.warn('%s', message, container);
};

/* ── the walk's state, per hydration ─────────────────────────────────────────────────────────────── */

/**
 * **The work that runs user code, held until the whole container matches** — flat tuples of six, in walk order (client
 * order): `[op, a, b, c, d, e]`. ONE array for every adoption, reused — allocating one per adoption cost a measured
 * share of hydration in collection alone. Each adoption owns the range from where the queue stood when it began, and
 * truncates back to that when it ends: a nested adoption (a queued setter rendering into its own element) pushes past
 * the outer's range and is gone again before the outer goes on.
 */
const queue: unknown[] = [];
const COMMIT = 0;
const APPLY = 1;
const HOOK = 2;
const CHILD = 3;
const HANDLE = 4;
const INSERT = 5;
const later = (op: number, a: unknown, b?: unknown, c?: unknown, d?: unknown, e?: unknown) => {
  queue.push(op, a, b, c, d, e);
};
/** The first place the two renders disagreed — for the warning. */
let why = '';

/** Why adoption stops: thrown, caught at the container, never escapes. */
const MISMATCH = {};
/** The KIND of the first disagreement — what the warning is said once per: `text`, `value`, `element`, `extra`. */
let kind = '';
const mismatch = (cause: string, at: Node | null, reason: false | (() => string)): never => {
  kind = cause;
  why = reason ? reason() : `${cause}: found ${describe(at)}`;
  throw MISMATCH;
};

/** A live node as a person would name it. */
const describe = (node: Node | null) =>
  node === null
    ? 'nothing'
    : node.nodeType === 1
      ? `<${(node as Element).localName}>`
      : node.nodeType === 3
        ? `the text ${JSON.stringify((node as Text).data.slice(0, 30))}`
        : node.nodeType === 8
          ? 'a comment'
          : `a ${node.nodeName} node`;

/** A value's text — the base's own conversion, once, as a client render converts it. */
const textOf = (value: unknown) => H[HANDOFF_TO_TEXT](value);

const isTemplateResult = (value: object): value is TemplateResult => (value as TemplateResult).strings !== undefined;

/** A template's opening markup, as its author wrote it — something to search the code for (development only). */
const opening = (result: TemplateResult) => {
  const text = result.strings.join('${…}').replace(/\s+/g, ' ').trim();
  return `\`${text.length > 60 ? `${text.slice(0, 60)}…` : text}\``;
};

/* ── where the walk stands ───────────────────────────────────────────────────────────────────────── */

/**
 * **Which bindings each canonical node carries**, built once per template the first time one is adopted: every
 * binding's node located through its path on the pristine canonical content, as `instantiate` locates it on a clone.
 */
const plans = new WeakMap<Template, Map<Node, number[]>>();
const planOf = (template: Template) => {
  let plan = plans.get(template);
  if (plan === undefined) {
    plans.set(template, (plan = new Map()));
    const kinds = template.$K;
    for (let i = 0; i < kinds.length; i++) {
      if (kinds[i] === IGNORED) continue;
      let node = template.$R;
      for (const step of template.$P[i]) {
        node = node.firstChild!;
        for (let hops = step; hops > 0; hops--) node = node.nextSibling!;
      }
      const owned = plan.get(node);
      if (owned === undefined) plan.set(node, [i]);
      else owned.push(i);
    }
  }
  return plan;
};

/** Where the walk stands (`types.ts`: `hydrate-slots` moves it too). */
type Cursor = HydrationCursor;

/** A comment carries no content: adoption neither matches nor requires one, at a node boundary. */
/**
 * **The node after `node` on this walk** — its next sibling, until `hydrate-slots` is wired: then the piece's own step,
 * which on a light host's walk gives the next light child. Only then can a light cursor exist, so a page without the
 * piece walks exactly as before it (a light check on every step cost Chrome's hydrate phase ~2%, measured 2026-10-07,
 * on pages with no light hosts at all) and carries none of its code.
 */
let next = (_cursor: Cursor, node: Node): Node | null => node.nextSibling;

const passComments = (cursor: Cursor) => {
  while (cursor.offset === 0 && cursor.node !== null && cursor.node.nodeType === 8) cursor.node = next(cursor, cursor.node);
};

/** Puts the cursor on a node boundary (splitting the text it stands in) and returns the node there. */
const boundary = (cursor: Cursor) => {
  if (cursor.offset > 0) {
    cursor.node = (cursor.node as Text).splitText(cursor.offset);
    cursor.offset = 0;
  }
  return cursor.node;
};

/** Inserts at the cursor — the walk inserts only text and the renderer's comment anchors, which run no user code. */
const plainInsert = (cursor: Cursor, node: Node) => cursor.parent.insertBefore(node, boundary(cursor));
/** Like `next`: the plain insert until `hydrate-slots` is wired, then light-aware — a run's anchors go to the piece. */
let insertHere: (cursor: Cursor, node: Node) => unknown = plainInsert;
const lightInsert = (cursor: Cursor, node: Node) => (cursor.light === undefined ? plainInsert(cursor, node) : piece![7](cursor, node));

/** Consumes exactly `text`, a static; anything else is a mismatch. Reads only. */
const expectText = (cursor: Cursor, text: string) => {
  while (text !== '') {
    passComments(cursor);
    const node = cursor.node;
    if (node === null || node.nodeType !== 3) return mismatch('text', node, __DEV__ && (() => `expected the text ${JSON.stringify(text)} and found ${describe(node)}`));
    const data = (node as Text).data;
    const take = Math.min(data.length - cursor.offset, text.length);
    if (data.slice(cursor.offset, cursor.offset + take) !== text.slice(0, take))
      return mismatch('text', node, __DEV__ && (() => `expected the text ${JSON.stringify(text)} and found ${JSON.stringify(data.slice(cursor.offset, cursor.offset + 30))}`));
    text = text.slice(take);
    cursor.offset += take;
    if (cursor.offset === data.length) {
      cursor.node = next(cursor, node);
      cursor.offset = 0;
    }
  }
};

/**
 * Claims a text node holding exactly `text`, a value — split out of the run it arrived in. `''` has no server
 * counterpart: a fresh empty text node is put in as its anchor.
 */
const claimText = (cursor: Cursor, text: string): Text => {
  if (text === '') {
    const anchor = cursor.parent.ownerDocument!.createTextNode('');
    insertHere(cursor, anchor);
    return anchor;
  }
  passComments(cursor);
  /** Split first: a text split runs no user code, so the walk may make it before the container is decided. */
  const node = boundary(cursor);
  if (node === null || node.nodeType !== 3)
    return mismatch('value', node, __DEV__ && (() => `expected a text node holding an interpolated value and found ${describe(node)}`));
  const data = (node as Text).data;
  if (!data.startsWith(text))
    return mismatch(
      'value',
      node,
      __DEV__ && (() =>
        `an interpolated value reads ${JSON.stringify(text)} here and the markup says ${JSON.stringify(data.slice(0, text.length))} ` +
        `— a value that stringifies differently on the server (a Date? locale formatting?) disagrees here`
    ));
  /** The rest of a split run is the same light child's, so it stands next; otherwise the walk moves on. */
  cursor.node = data.length > text.length ? (node as Text).splitText(text.length) : next(cursor, node);
  return node as Text;
};

/** Claims the element named `name` at the cursor. Reads only. */
const claimElement = (cursor: Cursor, name: string): Element => {
  passComments(cursor);
  const node = cursor.offset > 0 ? null : cursor.node;
  if (node === null || node.nodeType !== 1 || (node as Element).localName !== name)
    return mismatch('element', cursor.offset > 0 ? cursor.node : node, __DEV__ && (() => `expected <${name}> and found ${cursor.offset > 0 ? describe(cursor.node) : describe(node)}`));
  cursor.node = next(cursor, node);
  return node as Element;
};

/** The walk has consumed everything the template describes here: whatever is left is a mismatch. */
const finish = (cursor: Cursor, top = false) => {
  passComments(cursor);
  if (cursor.offset > 0 || (cursor.node !== null && (cursor.light === undefined || cursor.at! < cursor.end!)))
    mismatch('extra', cursor.node, __DEV__ && (() =>
      !top && cursor.parent.nodeType === 1
        ? `<${(cursor.parent as Element).localName}> contains ${describe(cursor.node)}, which the template does not describe`
        : `${describe(cursor.node)} follows everything the template describes`
    ));
};

/* ── the walk ────────────────────────────────────────────────────────────────────────────────────── */

/** One instance being adopted. */
/**
 * One instance being adopted. `found`: for a template with an instance hook, its live elements in TEMPLATE pre-order —
 * the walk pairs each canonical element with its live one, the only place that knows both orders.
 */
type Adoption = { template: Template; bindings: unknown[]; values: unknown[]; plan: Map<Node, number[]>; found: Element[] | null };

/** A filled slot's detached copy, from the piece — or `null`, and the element is claimed live. */
const copyAt = (canonical: Element, cursor: Cursor) => (served === null || fresh ? null : piece![2](canonical, cursor, served));

/** A filled slot's copy, adopted: everything inside it is committed fresh, as the client renders a slot it keeps. */
const adoptCopy = (canonical: Element, copy: Element, into: Adoption, owned: number[] | undefined) => {
  fresh = true;
  try {
    adoptElement(canonical, copy, into, owned);
  } finally {
    fresh = false;
  }
};

/**
 * **A binding the server never wrote** (inside a filled slot's detached copy): set up exactly as a client render's clone
 * sets it — its node, and `''` for a child position (the empty text the template parsed it as) or UNSET — and queued, so
 * the renderer's own first commit does the rest, text or template alike.
 */
const freshCommit = (into: Adoption, i: number, node: Node) => {
  into.bindings[i * 2] = node;
  into.bindings[i * 2 + 1] = into.template.$K[i] === SOLE ? H[HANDOFF_UNSET] : '';
  later(COMMIT, into.template, into.bindings, i, into.template.$K[i], into.values);
};

/** Adopts the canonical siblings from `canonical` on, against the live cursor. */
const walk = (canonical: Node | null, cursor: Cursor, into: Adoption) => {
  for (let node = canonical; node !== null; node = node.nextSibling) {
    const type = node.nodeType;
    if (type === 8) continue;
    const owned = into.plan.get(node);
    if (type === 3) {
      if (owned !== undefined) adoptChild(into, owned[0], cursor);
      else expectText(cursor, (node as Text).data);
    } else {
      const copy = copyAt(node as Element, cursor);
      if (copy === null) adoptElement(node as Element, claimElement(cursor, (node as Element).localName), into, owned);
      else adoptCopy(node as Element, copy, into, owned);
    }
  }
};

/** A value whose conversion to text runs no user code. */
const primitive = (value: unknown) => value === null || (typeof value !== 'object' && typeof value !== 'function');

/**
 * **One element binding, adopted** — seeded now (DOM reads only), its commit QUEUED. The seedable kinds are ATTR and BOOLEAN — ONLY those: their server DOM can
 * be compared to the client value without running user code, and seeding anything else (an EVENT's handler, a
 * setter) would skip work the client must do. Seeded with the CLIENT value, and only on exact equality.
 */
const commitBinding = (into: Adoption, i: number, kind: number, live: Element) => {
  const { template, bindings, values } = into;
  const slot = i * 2;
  const name = template.$N[i];
  bindings[slot] = kind >= EVENT && kind <= ADOPT ? new H[HANDOFF_SLOT](live) : live;
  bindings[slot + 1] = H[HANDOFF_UNSET];
  const raw = values[i];
  /**
   * Recorded, never written: a selection, and a control's state a person may have changed before the script arrived
   * (`isPersonState`), through `.name` or `!name` alike. Only this: any other `!name` on a plain element is the client's
   * to write (`!indeterminate` has no markup at all), and on a COMPONENT `!name` is never recorded — it is delivered (the
   * commit's `adoptProperty`). No first-party component holds such state before its script runs (`vera-select`'s value
   * lives in its internals and its template has no native control); a choice made between a child's hydration and its
   * parent's commit is overruled by the parent's `!name`, which is what `!` means on every client render.
   */
  if (kind === SELECT || kind === SELECT_INDEX || ((kind === LIVE || kind === PROPERTY) && /*@__NOINLINE__*/ isPersonState(live, name))) {
    bindings[slot + 1] = raw;
    return;
  }
  /** An element-position value applying itself is told it is adopting — a form control the user typed in stands. */
  if ((kind === REF || kind === SELECT_REF) && raw != null && typeof (raw as Applies)._$apply$ === 'function') {
    bindings[slot + 1] = raw;
    later(APPLY, raw, live, bindings[slot]);
    return;
  }
  if (kind === ATTR || kind >= RAW_STYLE) {
    const parts = template.$J[i];
    let text: string | null;
    if (parts === null) text = primitive(raw) ? (raw == null ? null : H[HANDOFF_TO_TEXT](raw)) : undefined!;
    else {
      text = parts[0];
      for (let p = 1; p < parts.length; p++) {
        const v = values[i + p - 1];
        if (!primitive(v)) {
          text = undefined!;
          break;
        }
        text += H[HANDOFF_TO_TEXT](v) + parts[p];
      }
    }
    /**
     * A style's or JSON block's whole text (a lone value, or statics and values composed): ADOPTED when the served text is the
     * composed text as the client writes it (`closedRawText`, the server's bytes) — seeded with the composed text, as the
     * base's commit stores it — and otherwise left to the base's commit, which rewrites it.
     */
    if (kind !== ATTR) {
      if (text !== undefined && kind !== RAW_ENCODED && live.textContent === /*@__NOINLINE__*/ closedRawText(text ?? '', kind === RAW_JSON)) {
        /** As the base's commit stores it: a lone value itself, a composed text otherwise. */
        bindings[slot + 1] = parts === null ? raw : text;
        return;
      }
    } else if (text !== undefined) {
      const server = live.getAttribute(name);
      /**
       * Equal — both texts, or both absent: the client value itself is seeded, exactly what the base's commit would
       * have stored. A binding naming no URL then has NOTHING to commit (its commit would return at `value ===
       * committed`), so nothing is queued; a URL-bearing one always commits, so a `javascript:` value the server wrote
       * is refused through the base, as on a fresh render.
       */
      if (server === text) {
        bindings[slot + 1] = parts === null ? raw : text;
        if (template.$L[i] === 0) return;
      } else if (text === null) bindings[slot + 1] = server;
      /** ↑ The client writes nothing and the server wrote something: a non-UNSET seed so the base REMOVES it. */
    }
  } else if (kind === BOOLEAN && live.hasAttribute(name) === !!raw) {
    bindings[slot + 1] = raw;
    if (template.$L[i] === 0) return;
  }
  later(COMMIT, template, bindings, i, kind, values);
};

/** `applies`, with an attribute taken away first. The one closure of `afterSpread`, made here so that V8 inlines none into a walk. */
const takingAway = (name: string, applies: Applies): Applies => ({
  _$apply$(element, key, run, adopting) {
    element.removeAttribute(name);
    applies._$apply$(element, key, run, adopting);
  },
});

/**
 * **An attribute after a spread in its tag** (`spreadAt`: the spread's entry in the queue). A spread's keys are written
 * when the queue runs, over whatever is served now, so the attribute is not seeded but queued, and commits after it as on
 * a client render. That commit takes nothing away for a nullish value, as a clone has nothing to take: for one served
 * and now nullish the spread's entry is given a value that takes the name away and then applies the spread, which may
 * write the name itself. The queue's own loop knows nothing of it: a test and a loop there cost every adopted row 115
 * instructions, on pages with no spread at all. Beside `commitBinding`, which every served binding runs: asked in there, it cost a row of three without a spread 185
 * instructions.
 */
const afterSpread = (into: Adoption, i: number, kind: number, live: Element, spreadAt: number): void => {
  into.bindings[i * 2] = live;
  into.bindings[i * 2 + 1] = H[HANDOFF_UNSET];
  if (kind === ATTR && into.values[i] == null) queue[spreadAt + 1] = /*@__NOINLINE__*/ takingAway(into.template.$N[i], queue[spreadAt + 1] as Applies);
  later(COMMIT, into.template, into.bindings, i, kind, into.values);
};

/**
 * An element's own bindings commit when the walk reaches it — before its content, in document pre-order, as a client
 * render commits them (queued) — then its content is adopted: as one SOLE value, or as canonical children.
 */
const adoptElement = (canonical: Element, live: Element, into: Adoption, owned: number[] | undefined) => {
  if (into.found !== null) into.found.push(live);
  let sole = -1;
  /** A content property (`.innerHTML`, `.textContent`…) writes this element's children itself — see below. */
  let content = false;
  /** Where the queue holds the first spread of the tag, or -1 (`afterSpread`). */
  let spreadAt = -1;
  if (owned !== undefined)
    for (const i of owned) {
      const kind = into.template.$K[i];
      if (kind === SOLE) sole = i;
      else {
        /** …and a style's or JSON block's text binding writes its element's text: no children to walk. */
        if (((kind === PROPERTY || kind === LIVE) && CONTENT_PROPERTY.test(into.template.$N[i])) || kind >= RAW_STYLE) content = true;
        if (spreadAt >= 0 && kind <= BOOLEAN) afterSpread(into, i, kind, live, spreadAt);
        else {
          commitBinding(into, i, kind, live);
          /** A value that applies itself is a spread, or may write as one: its entry is the last in the queue. */
          if (spreadAt < 0 && (kind === REF || kind === SELECT_REF) && queue[queue.length - 6] === APPLY) spreadAt = queue.length - 6;
        }
      }
    }
  /**
   * A light host the template places content into: walked in light order (`hydrate-slots`), not as its DOM stands —
   * unless a binding writes a RUN directly among those children (a value that is not text): its anchors would have to
   * span the host's slots, so that host falls back as before until runs are adopted in the client's own shape.
   */
  const inner: Cursor = piece?.[5](live, canonical, into.plan, into.values) ?? { parent: live, node: live.firstChild, offset: 0 };
  if (sole >= 0) adoptSole(into, sole, live, inner);
  /**
   * Content the template does not describe that is not the template's to describe: a `<textarea>`'s server content is
   * its default value, a custom element's children — when the template writes none — are that component's OWN render,
   * which it adopts itself, and a content property's element holds what that binding writes.
   */ else if (
    canonical.firstChild === null &&
    (content || live.localName === 'textarea' || live.localName.includes('-') || live.hasAttribute('is'))
  )
    return;
  else walk(canonical.firstChild, inner, into);
  finish(inner);
};

/** A value is TEXT at a child position when the base would write it as text. */
const isText = (value: unknown) => value != null && typeof value !== 'object';


/** A CHILD binding: text split to the value, or a part between two markers put in around what it adopts. */
const adoptChild = (into: Adoption, i: number, cursor: Cursor) => {
  if (fresh) {
    const placeholder = cursor.node!;
    cursor.node = placeholder.nextSibling;
    return freshCommit(into, i, placeholder);
  }
  const value = into.values[i];
  if (isText(value)) {
    into.bindings[i * 2] = claimText(cursor, textOf(value));
    into.bindings[i * 2 + 1] = value;
    return;
  }
  const part = new H[HANDOFF_CHILD_PART](cursor.parent.ownerDocument!.createComment(''), cursor.parent.ownerDocument!.createComment(''));
  insertHere(cursor, part.$s!);
  adoptValue(part, value, cursor);
  if (part.$e!.parentNode === null) insertHere(cursor, part.$e!);
  into.bindings[i * 2] = part;
  into.bindings[i * 2 + 1] = H[HANDOFF_UPGRADED];
};

/** A SOLE binding: its element's one text node, or a part that owns the element (no markers). */
const adoptSole = (into: Adoption, i: number, live: Element, inner: Cursor) => {
  const value = into.values[i];
  if (fresh) return freshCommit(into, i, live);
  if (isText(value)) {
    into.bindings[i * 2] = claimText(inner, textOf(value));
    into.bindings[i * 2 + 1] = value;
    return;
  }
  const part = new H[HANDOFF_CHILD_PART](null, null);
  part.$w = live;
  adoptValue(part, value, inner);
  into.bindings[i * 2] = part;
  into.bindings[i * 2 + 1] = H[HANDOFF_UPGRADED];
};

/** Adopts a template's instance at the cursor. */
const adoptInstance = (result: TemplateResult, cursor: Cursor): Instance => {
  let template = H[HANDOFF_GET_TEMPLATE](result);
  /** Adoption is in place: an extension resolving the template (namespaces) is asked with the LIVE parent. */
  if (template.$X) template = H[HANDOFF_RESOLVE](template, cursor.parent);
  const into: Adoption = {
    template,
    bindings: new Array(template.$K.length * 2 + (template.$X ? 1 : 0)),
    values: result.values,
    plan: planOf(template),
    found: template._$inst$ === undefined ? null : [],
  };
  const root = template.$R;
  const single = root.nodeType === 1;
  /** A single root is claimed here, not by the walk — so a `<slot>` at a template's root is asked here too. */
  const copy = single ? copyAt(root as Element, cursor) : null;
  const adopted = copy ?? (single ? claimElement(cursor, (root as Element).localName) : cursor.parent.ownerDocument!.createDocumentFragment());
  const instance = new H[HANDOFF_INSTANCE](template, result.strings, adopted, into.bindings);
  /**
   * **Its instance hook meets it before its bindings commit**, as a client instance does — told it was adopted, and
   * handed its elements in template order rather than a root to count from: an adopted root already holds what its
   * nested parts rendered, so counting would land on the wrong element (or, for a fragment, on none). Queued first;
   * the list is complete by the time the queue runs.
   */
  if (into.found !== null) later(HOOK, instance, into.found);
  if (copy !== null) adoptCopy(root as Element, copy, into, into.plan.get(root));
  else if (single) adoptElement(root as Element, adopted as Element, into, into.plan.get(root));
  else walk(root.firstChild, cursor, into);
  return instance;
};


/**
 * Adopts `value` into `part` — the same decisions, in the same order, as the server's serializer made them (templates,
 * lists, appliers, nodes, and every other object as its text), so a position adopts as exactly what was written.
 */
const adoptValue = (part: ChildPart, value: unknown, cursor: Cursor): void => {
  if (value == null) return;
  if (typeof value !== 'object') {
    part.$l = claimText(cursor, textOf(value));
    part.$v = value;
    part.$o = TEXT;
    return;
  }
  const held = (value as { $h?: TemplateResult }).$h;
  if (held !== undefined || isTemplateResult(value)) {
    part.$n = adoptInstance(held ?? (value as TemplateResult), cursor);
    part.$o = TEMPLATE;
    return;
  }
  /**
   * **A `'value'` handler is asked when the queue runs, with base precedence** (templates first, then the handlers).
   * The server never asks handlers — it wrote the value as the renderer's own types, or as its text — so the walk adopts
   * it as written; a handler that then claims it commits over the part, which clears what was adopted, and everything
   * queued for that content is skipped (`end`). Nothing claims: it stays adopted.
   */
  const handlers = registry.get('value') as ValueHandler[] | undefined;
  const at = handlers === undefined ? -1 : queue.length;
  if (handlers !== undefined) later(HANDLE, part, value, handlers, 0);
  adoptObject(part, value, cursor);
  if (at >= 0) queue[at + 4] = queue.length;
};

/** An object value that is not a template: a list, an applier, a node, or its text. */
const adoptObject = (part: ChildPart, value: object, cursor: Cursor) => {
  /** What a LIST is, as the renderer's `$p` decides it: `tests/renderer-list-twins.test.mjs` keeps the two equal. */
  if (Array.isArray(value) || (typeof (value as Iterable<unknown>)[Symbol.iterator] === 'function' && (value as Node).nodeType === undefined)) {
    /** Read once: a generator iterates once. */
    const list = Array.isArray(value) ? value : [...(value as Iterable<unknown>)];
    const items: Item[] = [];
    for (let i = 0; i < list.length; i++) items.push(adoptItem(list[i], cursor));
    part.$i = items;
    part.$o = LIST;
    return;
  }
  const applyChild = (value as { _$child$?: (part: ChildPart, previous: unknown, adopting: boolean) => unknown })._$child$;
  if (applyChild !== undefined) {
    /** What the server wrote for an applier cannot be delimited except as a SOLE element's whole content. */
    if (part.$w != null && cursor.node !== null) {
      part.$o = NODE;
      cursor.node = null;
      cursor.offset = 0;
    }
    if (part.$e !== null && part.$e.parentNode === null) insertHere(cursor, part.$e);
    part.$a = applyChild;
    part.$R = cursor.parent;
    later(CHILD, applyChild, value, part);
    return;
  }
  /**
   * A node the server could not have rendered: it goes where it belongs — QUEUED, since placing an element runs its
   * connected callback. A comment holds its place until then: inserted later at a captured `null`, it would land after
   * the anchors the walk appends meanwhile.
   */
  if ((value as Node).nodeType !== undefined) {
    const place = cursor.parent.ownerDocument!.createComment('');
    insertHere(cursor, place);
    later(INSERT, cursor.parent, value, place);
    part.$v = value;
    part.$o = NODE;
    return;
  }
  /** Every other object, as the server wrote it: its text, converted once. */
  part.$l = claimText(cursor, textOf(value));
  part.$v = value;
  part.$o = TEXT;
};

/** The root the template at this position will build — after an extension resolves it, as the base asks. */
const rootOf = (result: TemplateResult, cursor: Cursor) => {
  const template = H[HANDOFF_GET_TEMPLATE](result);
  return (template.$X ? H[HANDOFF_RESOLVE](template, cursor.parent) : template).$R;
};

/** Adopts one list item — the same shapes the base builds. */
const adoptItem = (value: unknown, cursor: Cursor): Item => {
  if (value !== null && typeof value === 'object' && isTemplateResult(value) && rootOf(value, cursor).nodeType === 1) {
    const instance = adoptInstance(value, cursor);
    instance.$k = (value as KeyedResult).key;
    return instance;
  }
  const part = new H[HANDOFF_CHILD_PART](cursor.parent.ownerDocument!.createComment(''), cursor.parent.ownerDocument!.createComment(''));
  insertHere(cursor, part.$s!);
  adoptValue(part, value, cursor);
  if (part.$e!.parentNode === null) insertHere(cursor, part.$e!);
  part.$k = (value as TemplateResult | null)?.key;
  return part;
};

/**
 * **A handler is asked with the part as a client render would hand it over — empty** — and the server's span stays
 * where it is meanwhile: a claim commits into the empty part and the span is removed after; no claim puts the adopted
 * state back. Copied whole (`{ ...part }`), so no field of the renderer's needs naming here — and so a handler that
 * declines must not write to the part (a field it ADDED would stay).
 */
const claimed = (part: ChildPart, value: unknown, handlers: ValueHandler[]) => {
  const was = { ...part };
  const span: Node[] = [];
  for (let node = part.$s === null ? part.$w!.firstChild : part.$s.nextSibling; node !== null && node !== part.$e; node = node.nextSibling)
    span.push(node);
  Object.assign(part, new H[HANDOFF_CHILD_PART](part.$s, part.$e), { $w: was.$w, $k: was.$k });
  for (let i = 0; i < handlers.length; i++) {
    const claim = handlers[i](part, value, was);
    /** Kept: the handler took ownership of what the base adopted — the adopted state comes back, its queue still runs. */
    if (claim === ADOPTED) break;
    if (claim) {
      for (const node of span) node.parentNode?.removeChild(node);
      return true;
    }
  }
  Object.assign(part, was);
  return false;
};

/**
 * **The queue runs** — once the whole container matched, inside the renderer's render bracket, in walk order. A handler
 * that claims its value skips everything queued for the content it replaced.
 */
const run = (from: number, to: number) => {
  const q = queue;
  for (let k = from; k < to; k += 6) {
    const op = q[k];
    if (op === COMMIT) H[HANDOFF_COMMIT](q[k + 1] as Template, q[k + 2] as unknown[], q[k + 3] as number, q[k + 4] as number, q[k + 5] as unknown[]);
    else if (op === APPLY) {
      H[HANDOFF_REMOVAL_WORK]();
      (q[k + 1] as Applies)._$apply$(q[k + 2] as Element, q[k + 3] as Slot, untracked, true);
    } else if (op === HOOK) H[HANDOFF_HOOK_UP](q[k + 1] as Instance, q[k + 2] as Element[], true);
    else if (op === CHILD) {
      const applyChild = q[k + 1] as (part: ChildPart, previous: unknown, adopting: boolean) => unknown;
      const part = q[k + 3] as ChildPart;
      if ((applyChild as { _$detach$?: unknown })._$detach$ !== undefined) H[HANDOFF_REMOVAL_WORK]();
      part.$z = applyChild.call(q[k + 2], part, undefined, true);
    } else if (op === HANDLE) {
      if (claimed(q[k + 1] as ChildPart, q[k + 2], q[k + 3] as ValueHandler[])) k = (q[k + 4] as number) - 6;
    } else {
      (q[k + 1] as Node).insertBefore(q[k + 2] as Node, q[k + 3] as Node);
      (q[k + 3] as ChildNode).remove();
    }
  }
};

/** A served light host — the piece reads the rest. */
const LIGHT_ATTR = 'data-vm-light';

/* ── the container ───────────────────────────────────────────────────────────────────────────────── */

/** A container's own SSR stylesheets lead its content and are not part of any template. */
const isSheet = (node: Node | null) => node !== null && node.nodeType === 1 && (node as Element).hasAttribute('data-vm-sheet');

/** Clears a container after a mismatch — every child but its SSR stylesheets. */
const clearPreservingStyles = (container: Node) => {
  for (let node = container.firstChild; node !== null; ) {
    const next: ChildNode | null = node.nextSibling;
    if (!isSheet(node)) container.removeChild(node);
    node = next;
  }
};

/**
 * **A container's first render, with children already there** — the renderer asks (the hook set at `HANDOFF_ADOPTER`). Adopts them and answers
 * true, or answers false having cleared them, and the renderer renders fresh.
 */
const adopt = (result: unknown, container: Node): boolean => {
  if (result === null || typeof result !== 'object' || !isTemplateResult(result as object)) return false;
  /**
   * **One walk's state per adoption.** The queue runs user code — a setter that renders into its own element, a component
   * set up synchronously — and that can adopt ANOTHER container in the middle of this one: its walk gets its own state,
   * and this one's is restored when it returns. Shared, a nested walk reset this one's state underneath it.
   */
  const from = queue.length;
  const saved = [why, kind, served] as const;
  piece = registry._$hydrateSlots$;
  if (piece !== undefined) {
    next = piece[6];
    insertHere = lightInsert;
  }
  try {
    return adoptContainer(result as TemplateResult, container, from);
  } finally {
    /** Run or dropped, this adoption's range goes — a throw included. */
    queue.length = from;
    [why, kind, served] = saved;
  }
};

const adoptContainer = (result: TemplateResult, container: Node, from: number): boolean => {
  const doc = container.ownerDocument ?? (container as Document);
  served = null;
  /** The root range is bounded before the walk: an insert at the root during it (a client-only node) needs the end. */
  let start: Comment | null = null;
  let end: Comment | null = null;
  let part: ChildPart;
  const host = container.nodeType === 1 ? (container as Element) : null;
  const spec = host === null ? null : host.getAttribute(LIGHT_ATTR);
  /**
   * **A light component the server did not render is rendered, not hydrated** — and keeps its children. With slots
   * wired, the server states the light tree on EVERY component host it renders, so a custom element without that
   * statement is client-made (by a template, or `createElement`): its children are light content, not server output, so
   * the walk declines without clearing them, and slots distributes them. (So slots must be wired on both sides: a host a
   * server rendered without it carries no statement, and is rendered on the client.)
   */
  if (spec === null && registry._$capture$ !== undefined && host?.localName.includes('-')) return false;
  try {
    /** A statement with runs needs the piece; one with none (`N:`) states no light content — its slots walk as elements. */
    if (spec?.endsWith(':') && piece === undefined) host!.removeAttribute(LIGHT_ATTR);
    else if (spec !== null) {
      /** No piece to read it: thrown before anything is touched, so the server's markup stands exactly as served. */
      if (piece === undefined) throw new Error(diagnostic('hydration', 'no hydrateSlots', 'hydration-slots', __DEV__ && PROSE['hydration-slots']()));
      if (piece[0] !== PROTOCOL) mismatch('protocol', container, () => `hydrateSlots protocol ${piece![0]}, expected ${PROTOCOL}`);
      served = piece[1](container as Element, mismatch);
    }
    let first: Node | null = container.firstChild;
    while (isSheet(first) || (first !== null && first === served?.carrier)) first = first!.nextSibling;
    /**
     * **Stylesheets alone are not server output** — a client-made shadow root holds one before its first render whenever
     * `styles` writes a `<style>` (string styles, or no `adoptedStyleSheets`). Nothing to adopt: rendered fresh after
     * them, without a fallback warning that would blame the server for a page it never rendered.
     */
    if (first === null && served === null) return false;
    start = doc.createComment('');
    container.insertBefore(start, first);
    end = container.appendChild(doc.createComment(''));
    part = new H[HANDOFF_CHILD_PART](start, end);
    const cursor: Cursor = { parent: container, node: first, offset: 0 };
    adoptValue(part, result, cursor);
    finish(cursor, true);
    piece?.[3](served);
  } catch (error) {
    start?.remove();
    end?.remove();
    if (error !== MISMATCH) throw error;
    /** A served host keeps its light content: captured into holding before the clear, distributed by the fresh render. */
    piece?.[4](served);
    /** Every build names the kind and the first node that disagreed; development adds the whole story, production the link. */
    warn(kind, diagnostic('hydration', why, 'hydration-fallback', __DEV__ && PROSE['hydration-fallback'](opening(result))), container);
    /** The queue is dropped unrun; the clear takes the walk's text splits and comments with the server's nodes. */
    clearPreservingStyles(container);
    return false;
  }
  /** Matched: the queue runs, inside the renderer's own render bracket (a stand-in part) — refs at its end, as always. */
  const to = queue.length;
  H[HANDOFF_COMMIT_AS](container, { $p: () => run(from, to) } as unknown as ChildPart, undefined, container);
  H[HANDOFF_ROOTS].set(container, part);
  return true;
};

/** `wire([renderer, hydration])` — after the renderer, whose `connect` sets the hand-off. */
export const hydration = (given: Registry) => {
  const handoff = given.$H;
  if (handoff === undefined) {
    console.warn(diagnostic('hydration', 'no renderer', 'hydration-no-renderer', __DEV__ && PROSE['hydration-no-renderer']()));
    return;
  }
  /**
   * **Another release's renderer: the page still works, rendered fresh** (Brian, 2026-10-02). The protocol and adopter
   * positions are the hand-off's FROZEN pair — the same in every protocol — so even a mismatched renderer can be asked to clear a
   * container's server markup before its first render; nothing else of the hand-off is read. Without that, the base
   * renderer keeps what a container holds and the server's markup would stand beside the client's.
   */
  if (handoff[HANDOFF_PROTOCOL] !== PROTOCOL) {
    const subject = `protocol ${handoff[HANDOFF_PROTOCOL]}, expected ${PROTOCOL}`;
    warn('protocol', diagnostic('hydration', subject, 'hydration-protocol', __DEV__ && PROSE['hydration-protocol']()));
    handoff[HANDOFF_ADOPTER]((_result, container) => {
      clearPreservingStyles(container);
      return false;
    });
    return;
  }
  H = handoff;
  registry = given;
  /** Slots, wired after or before this module, defers a served host's capture to the adoption (`_$capture$`). */
  given._$hydrating$ = true;
  untracked = given.$t ?? (((fn: (...args: unknown[]) => unknown, ...args: unknown[]) => fn(...args)) as Untracked);
  handoff[HANDOFF_ADOPTER](adopt);
};
