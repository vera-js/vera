/**
 * The server's DOM nodes: an element, a shadow root, a fragment, and the container they share.
 *
 * These hold their children as a **string**. Nothing in this package parses HTML, so queries answer
 * emptily and `insertBefore`/`cloneNode` are deliberately absent — they need a tree, and faking them
 * would misplace content silently. Everything else a real node exposes is either here or listed in
 * `tests/dom-surface.mjs` as out of scope with a reason, and both directions are enforced: the code
 * that runs on this DOM is *user* code, and for years every missing member was found by someone
 * tripping over it.
 */
import { interfaceFor } from './reflections.js';
import { JSON_BLOCK, asciiLower, asciiUpper, escapeHtml, escapeRawText, escapeStyleText, leadingNewline, normalizeNewlines, RAW_TEXT_ELEMENTS, RCDATA_ELEMENTS, VOID_ELEMENTS } from './escaping.js';
import { contentSpace, decode, parseFragment } from './parse.js';
import { addListener, removeListener, dispatch } from './events.js';
import * as select from './select.js';
import { datasetView, styleView, tokenListView } from './views.js';
import { currentRenderingTag, StyleSheetShim, toSheetSequence } from './stylesheets.js';
import { constructible, registry } from './registry.js';
import { PROSE } from './diagnostics.js';
import { once, ssrWarning } from './report.js';

/** `@verajs/styles`' mark on a light child's sheet in a shadow root (see `styleTags`). */
const LIGHT_SHEET = '_$veraLight$';

/**
 * Instances handed to `appendChild` before they have rendered, so the scan renders **them** rather
 * than a fresh copy built from their markup.
 *
 * The nested-component scan reads emitted markup and instantiates what it finds, which is right for
 * a tag written in a template and wrong for an element the component built itself: everything
 * assigned to it — `kid.rows = data`, the ordinary way to hand structured data to a child — was
 * lost, because an attribute cannot carry it and a fresh instance never saw it. The marker attribute
 * is the handle, and `renderComponent` removes it as it renders. Shared because the scan that reads the marker runs
 * in `index.ts`, outside the node that wrote it.
 */
export const pendingInstances = new Map<string, ElementShim>();

/**
 * The last instance id `markPending` handed out: shared, because an id must be unique across every container in the
 * process for the scan to find the one node it names.
 */
let instanceCount = 0;

/**
 * **Everywhere a marker lives besides the pending instances** (2026-11-25), and never empty while one is pending (the
 * first stamp records its node): a container whose stored
 * markup holds one (the serializer's stamped open tag, written into a light host, a copy of it, a template's raw text),
 * and a node parsed out of such markup, which carries the marker as an attribute but is not the pending instance.
 * Recorded as the markup is stored (`storeMarkup`) and as it is parsed, only while it is not empty, so a render that
 * stamps nothing never touches it; stripped and emptied as each render begins and ends (`clearPending`). Its size is
 * the one question every read asks ("is a marker live"), one read as the pending map's size was: asking both cost a
 * 50 KB read about 3-5% more, and asking through a function about 13% (measured, Node, 2026-11-25). Shared for the
 * reason `pendingInstances` is. Empty between renders unless work a render left behind stamps after it (a timer
 * appending a prepared child); reads hide that marker, and the next render's start strips it.
 */
const marked = new Set<ContainerShim>();

/**
 * One `ElementInternals` per element, as `attachInternals` guarantees. Kept here rather than in a field: only a custom
 * element that calls `attachInternals` ever has one.
 */
const internals = new WeakMap<ElementShim, InternalsShim>();

/** A retained child: an element, a text node or a comment — the nodes a container keeps by reference. */
type ChildShim = ElementShim | TextShim | CommentShim;

/** One of a container's children: a retained node, or a chunk of markup held as a string. */
type EntryShim = string | ChildShim;

/** Any node of this DOM: a container (element, shadow root, fragment), a text node or a comment. */
type NodeShim = ContainerShim | TextShim | CommentShim;

/** What a `CharacterDataShim` always is: the base is never instantiated on its own. */
type CharacterShim = TextShim | CommentShim;

/**
 * What the insertion methods take: a node to retain, or a fragment (or shadow root) whose children move
 * in. Anything else reaches only the foreign-object fallback, which keeps its `innerHTML`.
 */
type InsertableShim = ChildShim | FragmentShim | ShadowRootShim;

/**
 * A node read by duck typing, the way this file's feature checks read one — `node.openTag` to ask "is
 * this an element", `node.nodeType` to ask which kind it is. Every member is optional, because
 * whether it is there is the question being asked.
 */
type DuckNode = {
  readonly nodeType?: number;
  readonly nodeName?: string;
  readonly localName?: string;
  readonly _attributes?: Map<string, string>;
  readonly openTag?: () => string;
  readonly innerHTML?: string;
  readonly _rendered?: boolean;
};

/** The options a shadow root is opened with. `mode` is checked by `attachShadow`, not by the type. */
type ShadowInit = {
  mode?: ShadowRootMode;
  delegatesFocus?: boolean;
  clonable?: boolean;
  serializable?: boolean;
  slotAssignment?: SlotAssignmentMode;
};

/** An attribute node as `getAttributeNode` answers and `setAttributeNode` takes one. */
type AttributeNodeShim = { name: string; value: unknown };

/** What `attachInternals` hands back: inert, because none of what internals carry reaches markup. */
type InternalsShim = {
  shadowRoot: ShadowRootShim | null;
  form: null;
  labels: ElementShim[];
  willValidate: boolean;
  validity: { valid: boolean };
  validationMessage: string;
  states: Set<string>;
  setFormValue: () => void;
  setValidity: () => void;
  checkValidity: () => boolean;
  reportValidity: () => boolean;
};

/** A component's `attributeChangedCallback`. */
type AttributeObserver = (name: string, previous: string | null, value: string | null) => void;

/** An enumerated reflection: its known states, its answer when the attribute is missing, and when it is invalid. */
type EnumeratedReflection = readonly [known: readonly string[], missing: string | null, invalid: string];

/**
 * A boolean reflection table: `['attribute', default]` where the default differs per property, or a bare
 * attribute name whose default is `true`.
 */
type BooleanTable = Readonly<Record<string, string | readonly [attribute: string, fallback: boolean]>>;

/**
 * A markup chunk — a string entry — as a node-kind check reads it: `entry?.nodeType` is `undefined`
 * on a string, so a loop asking every entry for its kind sees it as a node of no kind.
 */
type MarkupChunk = { readonly nodeType?: undefined };

/** The `ShadowRootInit` flags that have a declarative attribute. */
type ShadowFlag = 'delegatesFocus' | 'clonable' | 'serializable';

/** An attribute as `attributes` lists it. */
type AttributeShim = {
  name: string;
  value: string;
  localName: string;
  namespaceURI: null;
  ownerElement: ElementShim;
};

/** `attributes`: an array of the attributes, carrying `NamedNodeMap`'s own methods. */
interface NamedNodeMapShim extends Array<AttributeShim> {
  getNamedItem(name: string): AttributeShim | null;
  getNamedItemNS(namespace: string | null, name: string): AttributeShim | null;
  item(index: number): AttributeShim | null;
  setNamedItem(attribute: AttributeNodeShim): AttributeShim | null;
  removeNamedItem(name: string): AttributeShim;
}

/** `childNodes`, `children` and the query results: an array, with `item()` and `namedItem()` on it. */
interface CollectionShim<T> extends Array<T> {
  item(index: number): T | null;
  namedItem(name: string): T | null;
}

/**
 * The HTML namespace, which is what `createElement` produces and what almost everything here is.
 *
 * It is load-bearing rather than decorative: **an HTML element folds tag and attribute names to
 * lower case, and an element in any other namespace does not.** `svg.setAttribute('viewBox', …)`
 * has to keep its capital B or the viewport is ignored, while `div.setAttribute('Data-Flag', …)`
 * has to lose its capitals or the `getAttribute('data-flag')` beside it reads `null`.
 */
export const HTML_NS = 'http://www.w3.org/1999/xhtml';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';
/** The eight hyphenated names SVG and MathML already define, which a custom element may not take. */
const RESERVED_NAMES = new Set([
  'annotation-xml',
  'color-profile',
  'font-face',
  'font-face-src',
  'font-face-uri',
  'font-face-format',
  'font-face-name',
  'missing-glyph',
]);
/** A name `define` accepts — the spec's rule, shared with `whenDefined` so the two refuse exactly the same names. */
export const validName = (name: unknown): name is string =>
  typeof name === 'string' && /^[a-z][^A-Z]*-[^A-Z]*$/.test(name) && !RESERVED_NAMES.has(name);
/** The HTML elements that take a shadow root besides a custom element, as the DOM standard lists them. */
const SHADOW_HOSTS = new Set(['article', 'aside', 'blockquote', 'body', 'div', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'main', 'nav', 'p', 'section', 'span']);

/**
 * The characters that make a name unusable, checked so the shim refuses what the platform refuses.
 *
 * **Deliberately the engines' rule and not jsdom's.** jsdom implements the XML `Name` production and
 * rejects `a(b)`, `a|b`, `a?b` and about fifty other shapes that every real engine accepts —
 * `tests/browser/spread-names.test.js` records that the engines refuse exactly `a b`, `a>b`, `a=b`
 * and `a/b`, and `CLAUDE.md` records the false finding that came of trusting jsdom here. So this is
 * the parser's whitespace (tab, LF, FF, CR, space), NUL, `>`, `=` and `/`, plus the empty string: strictly the set that
 * cannot survive being written into a tag, and nothing invented on top. Other controls and DEL survive — the tokenizer
 * keeps them in the name — and every engine accepts them (2026-11-23: `a\vb`, `a\x01b`, `a\x7fb`), so they are
 * accepted here too; NUL becomes U+FFFD and CR a line feed when parsed, so those two stay refused.
 */
const UNUSABLE_IN_A_NAME = /[\0\t\n\f\r />=]/;

/**
 * A tag name is checked slightly harder, because a quote or a `<` inside one **does** break the
 * markup where the same character inside an attribute name does not.
 */
const UNUSABLE_IN_A_TAG = /[\0\t\n\f\r "'<>/=]/;

/**
 * **A name that does not start with an ASCII letter** (2026-11-23), as every engine reads `createElement`'s: one that
 * starts with `:`, `_` or a character from U+0080 holds only ASCII letters and digits, `-`, `.`, `:`, `_` and characters
 * from U+0080; any other first character is refused (`1a`, `-a`, `.a`). Measured in Chromium 159, Firefox 159 and
 * WebKit 27.2: `_a`, `:a`, `éa`, `·a` and `_a·` are created, `_a!`, `éa!` and `éa b` are not. Asked only of a name whose
 * first character is not a letter, so a page's ordinary tags pay one comparison.
 */
const OTHER_START = /^[:_\u0080-\uffff][\w.:\-\u0080-\uffff]*$/;

/**
 * Declarative shadow DOM can carry more than the mode, and the extras are **not recoverable on the
 * client**: `attachShadow` reuses a declarative root and ignores the options it is handed, so a
 * component asking for `delegatesFocus: true` over server-rendered markup that omitted it keeps
 * `delegatesFocus === false` for the life of the page. Measured in Chromium. Focus delegation is an
 * accessibility behavior, so losing it silently under SSR is the kind of difference that never gets
 * reported — it just works worse.
 *
 * `slotAssignment: 'manual'` is served as `shadowrootslotassignment="manual"` (2026-11-23): without it the served root
 * is `named`, which `attachShadow` reuses, so the component's `slot.assign()` calls did nothing and every child showed
 * in the default slot. Measured headed in Chromium, Firefox and WebKit: with the attribute the served root is `manual`
 * and `assign()` takes effect.
 */
const SHADOW_ATTRIBUTES: ReadonlyArray<readonly [ShadowFlag, string]> = [
  ['delegatesFocus', 'shadowrootdelegatesfocus'],
  ['clonable', 'shadowrootclonable'],
  ['serializable', 'shadowrootserializable'],
];

/**
 * What an element and a shadow root both are: something that holds children as markup and can be
 * appended to, queried and listened to.
 *
 * Shared because they kept drifting. `ShadowRootShim` was built for the renderer and `ElementShim`
 * for core, so each was short of a different set of members — the router threw on
 * `shadowRoot.addEventListener`, component code threw on `element.dataset`, and every gap was found
 * by probing rather than by the two being one thing. Anything a container does belongs here.
 *
 * Queries answer emptily because this holds a **string**, not a tree; nothing in this package parses
 * HTML. `insertBefore` and `cloneNode` are deliberately absent for the same reason — they need a
 * tree, and faking them would misplace content silently.
 *
 * Events come from Node's own `EventTarget`, so `once`, `handleEvent`, `event.target`,
 * `stopImmediatePropagation` and the return value of `dispatchEvent` are all correct without this
 * package implementing any of them. They used to be no-ops that reported every event delivered, so
 * anything a component decided from its own event — a control reading back its change, a callback
 * dispatched at mount, a `preventDefault` deciding whether to proceed — took one branch here and
 * the other in a browser. **Bubbling is still absent**: with children held as a string there is no
 * ancestor chain to walk, so an event reaches its own element's listeners and stops.
 */
/**
 * One entry's markup. A retained node serializes itself **at output time**, which is the entire
 * point of keeping it: a mutation made after `appendChild` is still on the node when this runs.
 * The expression is the one `appendChild` used to inline, unchanged, so the bytes are identical.
 */
export const serializeElement = (element: ElementShim): string => {
  const open = element.openTag();
  /**
   * HTML's name-keyed rules are HTML's (2026-11-18): an SVG or MathML element named `link`, `img` or `pre` is an
   * ordinary element, which keeps its children and its end tag. The namespace is read only for a name that matches.
   */
  if (VOID_ELEMENTS.has(element.localName) && element._ns === HTML_NS) return open;
  const inner = element.markedHTML();
  /**
   * Content that starts with a line feed gets one more for the parser to take (`NEWLINE_TAKERS`) — unless the open
   * tag is parsed source still carrying the one the parser took from it, which is the only way it ends in anything
   * but `>` (see `parseFragment`). So the markup round-trips: what parses back is this element's content.
   */
  const name = element.localName;
  /** Named, not hashed: this runs for every element written. */
  const guard =
    (name === 'pre' || name === 'textarea' || name === 'listing') && element._ns === HTML_NS && open.charCodeAt(open.length - 1) === 62 && leadingNewline(inner, 0) !== 0;
  const close = element._sourceCloseTag ?? `</${name}>`;
  /** Two plain joins: an empty string joined into every element cost a server DOM's serialization ~2% (measured). */
  return guard ? open + '\n' + inner + close : open + inner + close;
};

const serializeEntry = (entry: EntryShim): string =>
  typeof entry === 'string'
    ? entry
    : typeof entry?.markup === 'function'
      ? entry.markup()
      : ((entry as DuckNode)?.innerHTML ?? '');

/**
 * The attribute list, with the `NamedNodeMap` methods on it. A free function taking the element so
 * nothing has to alias `this`, and one cast because the methods are added to an array.
 */
const namedNodeMap = (element: ElementShim): NamedNodeMapShim => {
  const all = [...element._attributes];
  const list = (
    (element._attributes.has(INSTANCE_ATTRIBUTE) ? all.filter(([name]) => shown(name)) : all).map(([name, value]): AttributeShim => ({
      name,
      value,
      localName: name,
      namespaceURI: null,
      ownerElement: element,
    }))
  ) as NamedNodeMapShim;
  list.getNamedItem = (name) => list.find((entry) => entry.name === asciiLower(`${name}`)) ?? null;
  list.getNamedItemNS = (_namespace, name) => list.getNamedItem(name);
  list.item = (index) => list[index] ?? null;
  list.setNamedItem = (attribute) => {
    const previous = list.getNamedItem(attribute?.name);
    element.setAttribute(attribute.name, attribute.value);
    return previous;
  };
  list.removeNamedItem = (name) => {
    const previous = list.getNamedItem(name);
    if (!previous)
      throw new DOMException(
        `Failed to execute 'removeNamedItem' on 'NamedNodeMap': No item with name '${name}' was found.`,
        'NotFoundError'
      );
    element.removeAttribute(name);
    return previous;
  };
  return list;
};

/** A node this DOM keeps by reference, rather than inlining its markup — see `appendChild`. */
const isNode = (value: unknown): value is ChildShim =>
  typeof (value as { markup?: unknown } | null | undefined)?.markup === 'function';

/**
 * The slot a node asks for. Text has no attributes, so it can only take the default slot.
 * A free function so neither caller has to alias `this` — see `equalNodes` for the same reason.
 *
 * **`null` means NOT SLOTTABLE, and that is the platform's own line.** Only elements and text are
 * slottables; a comment is never assigned to a slot (native `assignedNodes()` omits it, measured).
 * This answered `''` for everything that was not an element, which put COMMENTS in the default
 * slot's assignment — a server answering a question the client and the platform answer differently.
 *
 * **A deliberate twin of `slotNameOf` in `@verajs/renderer/slots`, byte-for-byte the same rule.**
 * Independent packages (CODE-PRINCIPLES #6) and ssr must not import the renderer at runtime, so
 * the rule is copied rather than shared — recorded here, so nobody "fixes" it into a dependency and so a change to one
 * is known to need the other. `tests/ssr-slot-assignment-parity.test.mjs` fails if they ever disagree.
 */
const slotNameOf = (node: ChildShim): string | null =>
  node.nodeType === 3 ? '' : node.nodeType === 1 ? (node.getAttribute('slot') ?? '') : null;
/** For the server's distributor (`slots.ts`) — an alias, so this module's own reads stay module-local. */
export const slotName = slotNameOf;

/**
 * **What a `<slot>` projects.** A slot shows the host's light-DOM children whose `slot` attribute
 * names it — the default slot taking everything unnamed. That is answerable on a server: the host,
 * its children and their names are all here. It answered nothing, so a component inspecting what it
 * had been given found an empty list and rendered its fallback content, on the server only.
 *
 * `flatten` falls back to the slot's own children when nothing is assigned, which is what makes it
 * the useful form: it answers "what will actually be shown here".
 */
const assignedTo = (slot: ElementShim, options?: { flatten?: boolean }): ChildShim[] => {
  const root = slot.getRootNode();
  const host = root?._host;
  if (!host) return options?.flatten ? nodesOf(slot) : [];
  const name = slot.getAttribute('name') ?? '';
  /** `slotNameOf` answers `null` for a non-slottable, which matches no name — comments out. */
  const assigned = nodesOf(host).filter((node) => slotNameOf(node) === name);
  return assigned.length || !options?.flatten ? assigned : nodesOf(slot);
};

/**
 * **`before`, `after` and `replaceWith`** — the `ChildNode` trio, which every one of these classes
 * needs and none can inherit from the other: text and comments extend `EventTarget` directly rather
 * than the container. Written once here and delegated to, rather than three times over.
 *
 * A plain string becomes a text node, which is what the spec says and what makes
 * `node.after('some text')` do the obvious thing instead of nothing.
 */
const insertAround = (
  node: ContainerShim | CharacterDataShim,
  inserted: Array<string | InsertableShim>,
  where: 'before' | 'after' | 'replace'
): void => {
  const parent = node._parent;
  if (!parent) return;
  /** A node with a parent is always one of the child kinds — shadow roots and fragments never get one. */
  const reference = where === 'after' ? node.nextSibling : (node as ChildShim);
  for (const one of inserted)
    parent.insertBefore(one instanceof NodeBaseShim ? one : new TextShim(one), reference);
  /**
   * **Unless the node replaced itself.** `x.replaceWith(x)` inserted `x` back where it was and then
   * removed it, so a node replaced by itself **disappeared** — measured against jsdom, which leaves
   * it in place.
   *
   * Same root cause as the `after` case above: this helper treated `node` and `inserted` as disjoint,
   * and every operation here allows them to overlap.
   */
  if (where === 'replace' && !inserted.includes(node as ChildShim)) parent.removeChild(node as ChildShim);
};

/**
 * **Structural equality, as the spec defines it** — type, name, attributes as a set, and children
 * pairwise. `isEqualNode` used to compare identity, which is what `isSameNode` is for, so two
 * elements built identically reported themselves different.
 *
 * A free function rather than a method so neither node has to be `this`: a shadow root and a
 * fragment are containers with no attributes and no `nodeName` of their own, and reaching for those
 * through `this` needs a cast that the lint rules and the type-checker disagree about.
 */
const equalNodes = (a: DuckNode, b: DuckNode | null | undefined): boolean => {
  if (a === b) return true;
  if (!b || b.nodeType !== a.nodeType || b.nodeName !== a.nodeName) return false;
  const mine = a._attributes ?? new Map();
  const theirs = b._attributes ?? new Map();
  /** The render's instance marker is not an attribute to code reading the DOM (see `unmarked`), so it does not count here. */
  const hidden = Number(mine.has(INSTANCE_ATTRIBUTE)) - Number(theirs.has(INSTANCE_ATTRIBUTE));
  if (mine.size - theirs.size !== hidden) return false;
  for (const [name, value] of mine) if (name !== INSTANCE_ATTRIBUTE && theirs.get(name) !== value) return false;
  const ours = nodesOf(a as ContainerShim);
  const others = nodesOf(b as ContainerShim);
  if (ours.length !== others.length) return false;
  return ours.every((child, index) => child.isEqualNode(others[index]));
};

/**
 * **Walks the tree**, as `textContent` is defined to. It used to strip tags out of the serialized
 * markup with a regular expression and undo the numeric escapes, which answered `a &amp; b` for an
 * element holding the text `a & b` — the entity spellings this package does not itself emit came
 * back raw. A comment contributes nothing, which is what the platform says.
 *
 * A chunk of markup this DOM could not parse has no nodes to walk, so it keeps the old treatment.
 */
const textOf = (container: ContainerShim): string => {
  parseChunks(container);
  let out = '';
  for (const entry of container._entries) {
    if (typeof entry === 'string')
      out += entry.replace(/<[^>]*>/gu, '').replace(/&#(\d+);/gu, (_, code) => String.fromCharCode(Number(code)));
    else if (entry.nodeType === 8) continue;
    else out += entry.textContent;
  }
  return out;
};


/**
 * The retained nodes among the entries.
 *
 * **Markup supplied as a string is not nodes**, and this is where that shows. Until a parser
 * arrives — a later, deliberately separate step — a container filled by `innerHTML`
 * or by the `children:` option has markup and no node view, so asking for one answers emptily —
 * which is a wrong answer, and says so rather than being discovered later as a defect.
 */
/**
 * **Parse the markup chunks, but only keep the result if it reproduces them exactly.**
 *
 * The parse is discarded unless re-serializing it is byte-identical to the string it came from, so
 * reading `children` can never change what the page renders — the worst case is the behavior that
 * was there before, plus a warning. That check is also what makes a parser defect cheap: a wrong
 * tree that does not round-trip is thrown away rather than served.
 */
export const parseChunks = (container: ContainerShim): void => {
  if (container._parsed) return;
  container._parsed = true;
  /** Parsed in the space the container's content is in (an `<svg>`'s interior as SVG, 2026-11-18). */
  const space = contentSpace(container as unknown as Parameters<typeof contentSpace>[0]);
  /**
   * **An HTML `<html>` element's content is not parsed** (2026-11-27): there the engines run the before-head, in-head
   * and after-head modes, which put `<div>a</div>` inside an implied `<body>` and add an implied `<head>`, and Chromium
   * 159, Firefox 159, WebKit 27.2 and jsdom agreed on 12 rows of which a plain fragment parse got 7 wrong. The markup
   * stays a string, as any declined markup does.
   */
  if (space === 'html' && (container as { localName?: string }).localName === 'html') return;
  const entries: EntryShim[] = [];
  let gained = false;
  for (const entry of container._entries) {
    if (typeof entry !== 'string') {
      entries.push(entry);
      continue;
    }
    const parsed = parseFragment(entry, {
      element: (name: string, namespaceURI?: string) => build(name, namespaceURI),
      text: (data: string) => new TextShim(data),
      comment: (data: string) => new CommentShim(data),
    }, space);
    let round = '';
    if (parsed) for (const node of parsed) round += serializeEntry(node);
    if (!parsed || round !== entry) {
      entries.push(entry);
      continue;
    }
    for (const node of parsed) if (typeof node !== 'string') node._parent = container;
    if (marked.has(container)) recordParsed(parsed);
    entries.push(...parsed);
    gained = true;
  }
  if (gained) container._entries = entries;
};

/**
 * **A collection is a plain array here, and that costs `item()` unless it is given one.**
 *
 * `childNodes`, `children` and the query methods answer with arrays rather than live `NodeList`s and
 * `HTMLCollection`s. That is deliberate and the reason is good — there is nothing to be live *over*
 * while a render is a single pass, and an array is more useful to the caller.
 *
 * But liveness is not the only difference, and the rest was a side effect rather than a decision:
 * `list.item(0)` is a plain method on both interfaces, `namedItem` on `HTMLCollection`, and an array
 * has neither. `list.item(0)` threw `TypeError` — from ordinary code, and from any library written
 * against the DOM rather than against arrays.
 *
 * The prototype is built once and shared. `item` answers `null` out of range, as the platform does,
 * rather than `undefined`.
 */
const COLLECTION_PROTOTYPE = Object.assign(Object.create(Array.prototype), {
  item(this: unknown[], index: number) {
    return this[index] ?? null;
  },
  /**
   * `HTMLCollection` only. **Document order, not `id` before `name`** — the spec says "the first
   * element in the collection" for which *either* holds, so a `name="x"` earlier in the tree wins
   * over an `id="x"` later.
   *
   * Written the other way round first, from memory, and caught by comparing against a real DOM
   * instead of against the expectation. The two orders are indistinguishable unless one element
   * carries the `name` and a *later* one carries the `id`, which is why the fixture has exactly that.
   */
  namedItem(this: Array<{ getAttribute?: (name: string) => string | null }>, name: string) {
    const wanted = `${name}`;
    return (
      this.find(
        (element) => element.getAttribute?.('id') === wanted || element.getAttribute?.('name') === wanted
      ) ?? null
    );
  },
});

/** The labelable elements (HTML's list; a form-associated custom element's labels are on its internals instead). */
export const LABELABLE = new Set(['button', 'input', 'meter', 'output', 'progress', 'select', 'textarea']);
/** Labelable as HTML says: one of those names in the HTML namespace, and never an `<input type=hidden>`. */
const labelable = (element: ElementShim): boolean =>
  element._ns === HTML_NS && LABELABLE.has(element.localName) && !(element.localName === 'input' && asciiLower(element.getAttribute('type') ?? '') === 'hidden');
/**
 * **A `<label>`'s labeled control**, by HTML's rule: with `for`, the first element in the label's tree whose id is
 * that value, if it is labelable (else none, never a fallback to a descendant); without `for`, its first labelable
 * descendant. `tree` is the label's root and everything under it, in tree order.
 */
const controlOf = (label: ElementShim, tree: ElementShim[]): ElementShim | null => {
  const named = label.getAttribute('for');
  if (named !== null) {
    const target = tree.find((element) => element.getAttribute('id') === named);
    return target !== undefined && labelable(target) ? target : null;
  }
  return (label.querySelectorAll('*') as unknown as ElementShim[]).find(labelable) ?? null;
};

/**
 * **`labels`: the `<label>`s whose labeled control is `element`**, in tree order (see `controlOf`), `null` on an
 * `<input type=hidden>`. Defined only on the labelable elements' interfaces (`interfaceFor`), as in every engine: it
 * was a getter on every element, so `'labels' in div` was true on the server alone. It read `undefined` everywhere
 * before that, so server code treated a control named by `label[for]` as unnamed. Computed at each read from the
 * element's root, so a list held across a change does not follow it, as a browser's live list does.
 */
export const labelsOf = (element: ElementShim): CollectionShim<ElementShim> | null => {
  if (!labelable(element)) return null;
  const root = element.getRootNode() as unknown as ContainerShim;
  const tree = [...((root as DuckNode).openTag ? [root as unknown as ElementShim] : []), ...(root.querySelectorAll('*') as unknown as ElementShim[])];
  return asCollection(tree.filter((label) => label.localName === 'label' && label._ns === HTML_NS && controlOf(label, tree) === element));
};

/** `getRootNode`'s walk (see it there): up through parents, then the served root a detached instance records, then — composed — out through each root's host. */
const rootOf = (node: ContainerShim, composed: boolean): ContainerShim => {
  let root = node;
  for (;;) {
    while (root._parent) root = root._parent;
    const enclosing = (root as ElementShim)._enclosing;
    if (enclosing) root = enclosing;
    else if (!composed || !root._host) return root;
    else root = root._host;
  }
};

const asCollection = <T>(list: T[]): CollectionShim<T> => {
  Object.setPrototypeOf(list, COLLECTION_PROTOTYPE);
  return list as CollectionShim<T>;
};
/** For `parsePage` (page.ts): a page's query answers with the same collection an element's does (`item()` included). */
export const pageCollection = asCollection;

/** **Elements only** — what `children` and every element-wise accessor mean. */
const elementsOf = (container: ContainerShim): CollectionShim<ElementShim> =>
  asCollection(nodesOf(container).filter((node) => (node as DuckNode).openTag) as ElementShim[]);

/**
 * **Says once that a container's markup was declined, so what reads its nodes does not see all of it** — `children`
 * and every query (`querySelector`, `getElementById`, …, through the descendant walk) alike: a query over a declined
 * chunk answered emptily and said nothing, where `children` warned. Called after `parseChunks`.
 */
export const sayDeclined = (container: ContainerShim): void => {
  /**
   * **Not `!nodes.length`.** That guard silenced this in the case that needs it most: a container
   * holding *both* parsed nodes and a declined chunk answered `children` with only the nodes, said
   * nothing, and still emitted the declined markup into the output. Some content visible and some
   * invisible is harder to diagnose than none visible, and it was the half with no warning.
   *
   * Dropping the guard is safe because a surviving string means exactly one thing. Measured: markup
   * that parses becomes nodes, `append('text')` becomes a **text node**, and even
   * `append('<p>x</b>')` becomes a text node — a string argument is text, not markup. The only entry
   * still a string after `parseChunks` is a chunk the parser declined, so there is no legitimate
   * content this can fire on. Checked once per container (the fast path, an object key); said once per process per
   * component (the tag key).
   */
  if (container._entries.some((entry) => typeof entry === 'string' && entry.trim()) && once('ssr-markup-declined', container)) {
    /**
     * **The message has to describe the parser that exists.** It used to say "markup assigned as a
     * string is not parsed on the server", which was true before `parse.js` and is now false for
     * almost everything: nested elements, attributes, void elements, comments, an unclosed tag, a
     * table fragment and raw text all parse. What reaches this line is the narrow case the parser
     * *declined* — markup it cannot re-serialize byte-identically, so it keeps the string rather than
     * hand back a tree the client would not build.
     *
     * The distinction changes the advice. "Not parsed" tells the author to rewrite working code with
     * `createElement`; the truth is that this particular markup was refused, and making it
     * well-formed is usually the fix.
     */
    const tag = currentRenderingTag();
    if (once('ssr-markup-declined', tag)) console.warn(ssrWarning((tag ? `<${tag}>` : 'the page'), 'ssr-markup-declined', PROSE['ssr-markup-declined']!()));
  }
};

const nodesOf = (container: ContainerShim): ChildShim[] => {
  parseChunks(container);
  const nodes = container._entries.filter((entry) => typeof entry !== 'string');
  sayDeclined(container);
  return nodes;
};

/** `EventTarget`'s prototype behind a constructor that does nothing — see `NodeBaseShim`. */
const EventTargetUninitialized = function EventTargetUninitialized() {} as unknown as { new (): EventTarget; prototype: EventTarget };
EventTargetUninitialized.prototype = EventTarget.prototype;

/**
 * **Text and comments are nodes.**
 *
 * They were not: `createTextNode` returned an object literal with an `innerHTML` string, so it had
 * no identity, no parent and no `nodeType`, and appending one inlined its markup and lost the node.
 * `childNodes` therefore reported `1` for `text <b>bold</b> tail`, where every browser says `3`.
 *
 * Like an element, a parsed one keeps **the exact bytes it came from** so re-serializing reproduces
 * the input — `&amp;` stays `&amp;` rather than becoming this package's `&#38;` — and falls back to
 * escaping its data the moment somebody writes to it.
 */
/**
 * **`Node` itself — the one base every node of this DOM shares** (2026-10-09). Text and comments were a separate
 * line from containers, and `Node` was the container class, so `text instanceof Node` answered `false` where every
 * engine answers `true`, and a Node-typed parameter could not tell a node from any object: `appendChild({})` and
 * `replaceChild({}, child)` were accepted, `contains({})` answered `false`, `removeChild(null)` threw the wrong class.
 * Measured by differential against jsdom (tests/ssr-imitations-differential).
 *
 * **On `EventTarget`'s prototype, without running its constructor** (2026-11-22). Node's constructor allocates a
 * listener map on every node, and these classes never use it: their listeners and dispatch live in `events.js`, and
 * both branches override all three methods. Every node paid it anyway — 9.4% of parsing a 50 KB article assigned as
 * `.innerHTML` (inclusive, warm profile), and a share of every render that builds nodes. It extends a constructor that
 * does nothing, whose prototype IS `EventTarget.prototype`, so `node instanceof EventTarget` stays true, as in every engine.
 * One call reaches Node's own state and differs: `EventTarget.prototype.addEventListener.call(node, …)` throws here
 * (Node keeps listeners in a slot this constructor never creates), where an engine accepts it; the node's own methods,
 * which every ordinary caller reaches, are this package's.
 */
export class NodeBaseShim extends EventTargetUninitialized {
  constructor() {
    super();
    /** `new Node()` is an `Illegal constructor` in every engine — the interface is abstract. */
    if (new.target === NodeBaseShim) throw new TypeError('Illegal constructor');
  }
}

/** The token this DOM's own creation paths hand `ElementShim` — see its constructor. Module-local, so it cannot be forged. */
const MADE = Symbol('made');

/**
 * **A Node-typed WebIDL parameter refuses what is not a node**, with the platform's `TypeError`. Being lenient here only
 * moves the failure to the client, where the same call throws with the server's context gone.
 */
const mustBeNode = (value: unknown, method: string, position: number): void => {
  if (!(value instanceof NodeBaseShim))
    throw new TypeError(`Failed to execute '${method}' on 'Node': parameter ${position} is not of type 'Node'.`);
};
/**
 * **A document is never a child** (2026-11-23): every engine's `appendChild(document)`, `insertBefore` and `append`
 * raise `HierarchyRequestError`, where this DOM's document (not a node shim) was refused as not a node, or appended as
 * the text `[object Object]`. Asked only once the value is known not to be a node shim.
 */
const notADocument = (value: unknown, method: string): void => {
  if ((value as { nodeType?: unknown } | null)?.nodeType === 9)
    throw new DOMException(`Failed to execute '${method}' on 'Node': Nodes of type '#document' may not be inserted inside nodes of type 'Element'.`, 'HierarchyRequestError');
};
/** `mustBeNode` for the node being inserted. */
const mustBeChild = (value: unknown, method: string): void => {
  if (!(value instanceof NodeBaseShim)) {
    notADocument(value, method);
    mustBeNode(value, method, 1);
  }
};
/** A required argument that is absent: WebIDL counts arguments before it converts them. */
const required = (method: string, needed: number, present: number): void => {
  if (present < needed)
    throw new TypeError(`Failed to execute '${method}' on 'Node': ${needed} argument${needed === 1 ? '' : 's'} required, but only ${present} present.`);
};

export class CharacterDataShim extends NodeBaseShim {
  declare _data: string;
  /** The bytes a parsed node came from, until something writes to it. */
  declare _source: string | null;
  declare _parent: ContainerShim | null;
  declare isConnected: boolean;
  constructor(data: unknown) {
    super();
    /** Abstract too: `new CharacterData()` is refused, where `new Text()` and `new Comment()` are not. */
    if (new.target === CharacterDataShim) throw new TypeError('Illegal constructor');
    this._data = `${data}`;
    this._source = null;
    this._parent = null;
    this.isConnected = true;
  }
  /**
   * **Text and a comment hold no children** (2026-11-23): every engine's `text.appendChild(node)` raises
   * `HierarchyRequestError`, where this DOM had no such method and threw a `TypeError` naming it.
   */
  appendChild(_node: unknown): never {
    throw new DOMException(`Failed to execute 'appendChild' on 'Node': This node type does not support this method.`, 'HierarchyRequestError');
  }
  insertBefore(_node: unknown, _reference: unknown): never {
    throw new DOMException(`Failed to execute 'insertBefore' on 'Node': This node type does not support this method.`, 'HierarchyRequestError');
  }
  /** Registered here rather than on the platform's `EventTarget`; see `events.js`. */
  override addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean
  ): void {
    addListener(this, type, callback, options);
  }
  override removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean
  ): void {
    removeListener(this, type, callback, options);
  }
  override dispatchEvent(event: Event): boolean {
    return dispatch(this, event);
  }
  get data(): string {
    return this._data;
  }
  set data(value: unknown) {
    this._data = `${value}`;
    this._source = null;
  }
  get nodeValue() {
    return this._data;
  }
  set nodeValue(value: unknown) {
    this.data = value;
  }
  get textContent(): string {
    return this._data;
  }
  set textContent(value: unknown) {
    this.data = value;
  }
  get length() {
    return this._data.length;
  }
  get parentNode() {
    return this._parent;
  }
  get parentElement(): ElementShim | null {
    return (this._parent as DuckNode | null)?.openTag ? (this._parent as ElementShim) : null;
  }
  get childNodes(): ChildShim[] {
    return [];
  }
  get firstChild() {
    return null;
  }
  get lastChild() {
    return null;
  }
  hasChildNodes() {
    return false;
  }
  get ownerDocument() {
    return globalThis.document ?? null;
  }
  get nextSibling(): ChildShim | null {
    return this._siblingAt(1);
  }
  get previousSibling(): ChildShim | null {
    return this._siblingAt(-1);
  }
  _siblingAt(step: number, view: (container: ContainerShim) => ChildShim[] = nodesOf): ChildShim | null {
    if (!this._parent) return null;
    const siblings = view(this._parent);
    const index = (siblings as readonly unknown[]).indexOf(this);
    return index === -1 ? null : (siblings[index + step] ?? null);
  }
  remove(this: CharacterShim): void {
    this._parent?.removeChild(this);
  }
  before(...nodes: Array<string | InsertableShim>): void {
    insertAround(this, nodes, 'before');
  }
  after(...nodes: Array<string | InsertableShim>): void {
    insertAround(this, nodes, 'after');
  }
  replaceWith(...nodes: Array<string | InsertableShim>): void {
    insertAround(this, nodes, 'replace');
  }
  isSameNode(node: unknown): boolean {
    if (node != null) mustBeNode(node, 'isSameNode', 1);
    return node === this;
  }
  isEqualNode(node: { readonly nodeType?: number; readonly data?: unknown } | null | undefined): boolean {
    if (node != null) mustBeNode(node, 'isEqualNode', 1);
    /** `nodeType` is the subclass's — this base is never instantiated on its own. */
    return node?.nodeType === (this as DuckNode).nodeType && node?.data === this._data;
  }
  contains(node: unknown): boolean {
    required('contains', 1, arguments.length);
    if (node != null) mustBeNode(node, 'contains', 1);
    return node === this;
  }
  getRootNode(): CharacterDataShim | ContainerShim {
    if (!this._parent) return this;
    return this._parent.getRootNode();
  }
  appendData(value: unknown): void {
    this.data = this._data + `${value}`;
  }
  substringData(offset: number, count: number): string {
    return this._data.substr(offset, count);
  }
}

export class TextShim extends CharacterDataShim {
  get nodeType(): 3 {
    return 3;
  }
  get nodeName(): '#text' {
    return '#text';
  }
  get wholeText(): string {
    return this._data;
  }
  /**
   * **A text node is written by its PARENT's rule — the platform's serialization rule, and the one place this DOM
   * decides it.** Inside `<style>`/`<script>` it is raw, with only the element's own end tag neutralized
   * (`escapeRawText`); everywhere else, `<textarea>` and `<title>` included, it is escaped. Untouched parsed text keeps
   * the bytes it came from. Raw-text content used to be stored as MARKUP by `textContent`/`value`, which nothing then
   * escaped: `textarea.value = '</textarea><img onerror=…>'` closed the element and served the `<img>`.
   */
  markup(): string {
    if (this._source !== null) return this._source;
    const parent = this._parent as { localName?: string; _ns?: string } | null;
    const name = parent?.localName;
    /**
     * Named, not looked up: a lookup keyed by every parent's name is a megamorphic load on every text node written. Raw
     * text is decided by WHERE THE BROWSER PARSES the element (`parsedAsHtml`), not by the namespace it was created in
     * (2026-11-23): an HTML `<style>` appended to an `<svg>` is served as `<svg><style>`, which a browser reads as SVG's,
     * its content markup, so raw text there let `<img onerror=…>` run in Chromium, Firefox and WebKit. A JSON data
     * block's text keeps `<` out as `\u003c` (`escapeRawText`'s `json`): the static tier writes one here.
     */
    return (name === 'style' || name === 'script') && parsedAsHtml(parent as unknown as Ancestry)
      ? escapeRawText(this._data, name === 'script' && JSON_BLOCK.test((parent as unknown as ElementShim).getAttribute('type') ?? '') ? 'json' : name)
      : escapeHtml(this._data);
  }
  cloneNode(): TextShim {
    const copy = new TextShim(this._data);
    copy._source = this._source;
    return copy;
  }
  /** Splits at `offset`, leaving this node with the first half and inserting the second after it. */
  splitText(offset: number): TextShim {
    const tail = new TextShim(this._data.slice(offset));
    this.data = this._data.slice(0, offset);
    if (this._parent) this._parent.insertBefore(tail, this.nextSibling);
    return tail;
  }
}

/** What the walk reads of a node: its parent, and an element's namespace. */
type Ancestry = { readonly _parent: Ancestry | null; readonly _ns?: string };
/**
 * **Whether a browser parses this element as HTML where it is served**: its nearest ancestor outside HTML's namespace
 * decides, by the space that ancestor's content is parsed in (`contentSpace`: an `<svg>` or `<math>` element's is
 * foreign, a `<foreignObject>` or `<mi>`'s is HTML); with none, it is HTML. An HTML element between them is passed
 * over whether or not it would break out of the foreign content, so a doubtful element's text is escaped: wrong only in
 * how CSS reads `&gt;`, never in what runs. Read only for a `<style>` or `<script>`'s text.
 */
const parsedAsHtml = (element: Ancestry): boolean => {
  for (let at = element._parent; at !== null; at = at._parent) {
    if (at._ns === undefined || at._ns === HTML_NS) continue;
    const space = contentSpace(at as unknown as ElementShim);
    return space !== 'svg' && space !== 'math';
  }
  return true;
};

export class CommentShim extends CharacterDataShim {
  get nodeType(): 8 {
    return 8;
  }
  get nodeName(): '#comment' {
    return '#comment';
  }
  markup(): string {
    return this._source ?? `<!--${this._data}-->`;
  }
  cloneNode(): CommentShim {
    const copy = new CommentShim(this._data);
    copy._source = this._source;
    return copy;
  }
}

export class ContainerShim extends NodeBaseShim {
  declare _entries: EntryShim[];
  declare _parent: ContainerShim | null;
  declare isConnected: boolean;
  /** Whether the markup chunks have been looked at; see `parseChunks`. */
  declare _parsed?: boolean;
  /**
   * A shadow root's host. Declared on the base because any chain's root is read for it — only
   * `ShadowRootShim` sets it, and on every other container it is absent.
   */
  declare _host?: ElementShim | null;
  constructor() {
    super();
    /**
     * **Children are entries, not one string.** Each entry is either a retained node or a chunk of
     * raw markup. Serialization happens when `innerHTML` is *read*, not when a child is appended —
     * appending used to serialize immediately and drop the node, so `appendChild(kid)` followed by
     * `kid.textContent = 'x'` rendered `<b></b>` and lost the text with no diagnostic.
     */
    this._entries = [];
    this._parent = null;
    /** A server-rendered node is in the document being built, so it is connected. */
    this.isConnected = true;
  }
  /** Registered here rather than on the platform's `EventTarget`; see `events.js`. */
  override addEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: AddEventListenerOptions | boolean
  ): void {
    addListener(this, type, callback, options);
  }
  override removeEventListener(
    type: string,
    callback: EventListenerOrEventListenerObject | null,
    options?: EventListenerOptions | boolean
  ): void {
    removeListener(this, type, callback, options);
  }
  override dispatchEvent(event: Event): boolean {
    return dispatch(this, event);
  }
  /** The content as component code reads it: the render's instance markers left out (see `unmarked`). */
  get innerHTML(): string {
    return unmarked(this.markedHTML());
  }
  /**
   * The content as the render writes it, instance markers included: what the serializer, the nested-component scan
   * and every internal read use (see `unmarked`).
   */
  markedHTML(): string {
    /**
     * A void element's children exist in the DOM but never in its serialization — the HTML
     * serialization algorithm skips them, so engines answer `""` here even with children attached
     * (measured, Chromium and jsdom agreeing; `childNodes` still reports them, and `textContent`
     * still reads their text, because those are DOM questions, not serialization ones).
     * `serializeElement` already knew this for `outerHTML`; the getter did not, so a component
     * reading its own `innerHTML` got a different answer server-side. `localName` is undefined on
     * a fragment or shadow root, so the guard cannot fire off an element.
     */
    if (VOID_ELEMENTS.has((this as { localName?: string }).localName ?? '') && (this as { _ns?: string })._ns === HTML_NS) return '';
    let out = '';
    for (const entry of this._entries) out += serializeEntry(entry);
    return out;
  }
  set innerHTML(markup: unknown) {
    for (const entry of this._entries) if (typeof entry !== 'string') entry._parent = null;
    /**
     * **`[LegacyNullToEmptyString]`** — `innerHTML` stores `''` for `null`, not the word `"null"`.
     * Same rule as `input.value` and `textarea.value` in `reflections.js`, and the same rule the
     * README already records as fixed for `textContent`; it was fixed there for the member rather
     * than for the class, so the rest of the class stayed wrong. `undefined` is not special-cased —
     * the platform stringifies it.
     */
    const text = markup === null ? '' : `${markup}`;
    /**
     * A raw-text element's markup is never markup: the platform parses it as ONE text node (decoded in RCDATA), so it
     * is stored as one — and written by the text node's rule (`TextShim.markup`), never as given.
     */
    const name = (this as { localName?: string }).localName ?? '';
    /** HTML's alone (2026-11-18): an SVG or MathML element of a raw-text name parses its markup. */
    if (RAW_TEXT_ELEMENTS.has(name) && (this as { _ns?: string })._ns === HTML_NS) {
      const data = normalizeNewlines(text);
      this._replaceWithText(RCDATA_ELEMENTS.has(name) ? decode(data) : data);
      return;
    }
    this._entries = text === '' ? [] : [storeMarkup(this, text)];
    /** New markup has not been looked at yet, whatever was true of the markup it replaced. */
    this._parsed = false;
  }
  /** Children replaced by one text node holding `data` — none for `''`, as `textContent` does. */
  _replaceWithText(data: string): void {
    for (const entry of this._entries) if (typeof entry !== 'string') entry._parent = null;
    this._entries = [];
    this._parsed = true;
    if (data === '') return;
    const node = new TextShim(data);
    node._parent = this;
    this._entries.push(node);
  }
  /**
   * **Every insertion path places its nodes here, at `at`, replacing `replace` entries** — `appendChild`,
   * `insertBefore` and `replaceChild` (and everything that routes through them: `before`, `after`, `replaceWith`,
   * `prepend`, `append`). They each kept their own copy, and only `appendChild`'s knew that a FRAGMENT hands over its
   * children and is left empty: `insertBefore` and `replaceChild` inserted a fragment as its markup, so the children
   * never arrived where a browser puts them and the fragment still reported having them. And none of them noticed
   * markup TEXT arriving after this container had been parsed, so a query never saw it: inserting text resets `_parsed`.
   * The caller has already detached `node` from any parent.
   */
  _place(node: InsertableShim, at: number, replace: number): void {
    let incoming: EntryShim[];
    if (node.nodeType === 11) {
      incoming = (node as FragmentShim)._entries;
      (node as FragmentShim)._entries = [];
      /** A fragment's stored markup moves here, and with it whatever marker it holds. */
      if (marked.has(node as FragmentShim)) marked.add(this);
    } else if (isNode(node)) {
      /**
       * **A component code built that has not rendered is marked, whichever call places it**, so the scan over this
       * markup renders THIS instance, with what it was given, and not a new one built from the tag it writes (see
       * `pendingInstances`). Only `appendChild` marked, so `insertBefore`, `before`, `after`, `replaceWith` and
       * `replaceChild` served the component without it. An element PARSED from a component's tag is no instance (a
       * parse constructs none) and is never marked: moved, or put back under its shadow host, it was served empty, as
       * the component with none of its code run. Asked by `instanceof`, which a class registered through a Proxy and a
       * function-style one answer too; `constructor` names neither.
       */
      if (node.nodeType === 1 && !(node as ElementShim)._rendered) {
        const Class = registry.get((node as ElementShim).localName);
        if (Class !== undefined && (node as unknown) instanceof Class) markPending(node as ElementShim);
      }
      incoming = [node];
    } else incoming = [(node as unknown as DuckNode)?.innerHTML ?? ''];
    for (const entry of incoming)
      if (isNode(entry)) entry._parent = this;
      else this._parsed = false;
    this._entries.splice(at, replace, ...incoming);
  }
  appendChild<T extends InsertableShim>(node: T): T {
    /**
     * **Not a node is a `TypeError`, as it is in a browser.** `appendChild(null)` was a silent no-op
     * here and throws in every engine, so `this.appendChild(maybeMissing)` — ordinary code —
     * rendered a server page with the child quietly absent and then crashed the client.
     */
    mustBeChild(node, 'appendChild');
    /**
     * **A node cannot contain itself.** Retaining nodes makes this reachable where inlining markup
     * never could: appending an ancestor into its own descendant would recurse forever the next
     * time anything read `innerHTML`. Every engine throws `HierarchyRequestError`.
     */
    let contains = node === (this as ContainerShim);
    for (let above = this._parent; above && !contains; above = above._parent)
      if (above === node) contains = true;
    if (contains)
      throw new DOMException(
        `Failed to execute 'appendChild' on 'Node': The new child element contains the parent.`,
        'HierarchyRequestError'
      );
    /** A fragment hands over its children and is left empty — see `_place`, which every insertion path shares. */
    if (node.nodeType !== 11 && isNode(node)) node._parent?._detach(node);
    this._place(node, this._entries.length, 0);
    return node;
  }
  /**
   * **Position a node among the children**, which needed a tree and now has one. `reference` of
   * `null` appends, as the platform says, and a reference that is not a child is a `NotFoundError`
   * rather than a silent append — the difference between "put it at the end" and "you asked about
   * a node I do not have" is exactly the kind of thing a server should not paper over.
   */
  insertBefore<T extends InsertableShim>(node: T, reference: ChildShim | null | undefined): T {
    required('insertBefore', 2, arguments.length);
    mustBeChild(node, 'insertBefore');
    if (reference === null || reference === undefined) return this.appendChild(node);
    mustBeNode(reference, 'insertBefore', 2);
    if (this._entries.indexOf(reference) === -1)
      throw new DOMException(
        `Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be ` +
          `inserted is not a child of this node.`,
        'NotFoundError'
      );
    let contains = node === (this as ContainerShim);
    for (let above = this._parent; above && !contains; above = above._parent)
      if (above === node) contains = true;
    if (contains)
      throw new DOMException(
        `Failed to execute 'insertBefore' on 'Node': The new child element contains the parent.`,
        'HierarchyRequestError'
      );
    /**
     * **Inserting a node before itself is a no-op, and it was not.** The spec's pre-insert step 3 is
     * "if referenceChild is node, then set referenceChild to node's next sibling", and without it the
     * detach below removes `node` and the `indexOf(reference)` that follows returns `-1` — so
     * `splice(-1, 0, node)` puts it back **before the last child** instead of where it was.
     *
     * Reached in practice through `after()`: `insertAround` computes its reference once, up front, so
     * `a.after(b)` where `b` is already `a`'s next sibling becomes exactly `insertBefore(b, b)`.
     * Measured against jsdom, with `n` children the node landed at index `n - 2` every time — two
     * children put it *first*, five put it second-to-last, and **three put it back where it belonged**,
     * which is the size a hand-written test uses.
     *
     * Found by fuzzing sequences of tree mutations rather than operations one at a time; every
     * individual member here already agreed with jsdom.
     */
    if (reference === node) {
      reference = node.nextSibling;
      if (reference === null) return this.appendChild(node);
    }
    if (node.nodeType !== 11 && isNode(node)) node._parent?._detach(node);
    /** Re-found after the detach: moving a node forwards within one parent shifts the index. */
    this._place(node, this._entries.indexOf(reference), 0);
    return node;
  }
  /**
   * **`moveBefore` is `insertBefore` with a precondition**: the node must already have a parent.
   * Measured on Chromium and Firefox, which agree on all of it (WebKit does not implement it yet):
   * an unparented node is a `HierarchyRequestError`, and a *parented* node with a reference that is
   * not a child here is a `NotFoundError` — a different error from the same call depending on which
   * argument is wrong, and checked in that order.
   *
   * The point of the API in a browser is moving a node without tearing down its state. There is no
   * state to preserve on a server, so this is a move; having it means code written for the browser
   * runs here rather than hitting a missing method.
   */
  moveBefore<T extends InsertableShim>(node: T, reference: ChildShim | null | undefined): T {
    required('moveBefore', 2, arguments.length);
    mustBeChild(node, 'moveBefore');
    if (reference !== null && reference !== undefined) mustBeNode(reference, 'moveBefore', 2);
    if (!node._parent)
      throw new DOMException(
        `Failed to execute 'moveBefore' on 'Node': The node to be moved has no parent.`,
        'HierarchyRequestError'
      );
    if (reference !== null && reference !== undefined && this._entries.indexOf(reference) === -1)
      throw new DOMException(
        `Failed to execute 'moveBefore' on 'Node': The node before which the new node is to be ` +
          `inserted is not a child of this node.`,
        'NotFoundError'
      );
    return this.insertBefore(node, reference ?? null);
  }
  replaceChild(node: InsertableShim, old: ChildShim): ChildShim {
    mustBeChild(node, 'replaceChild');
    mustBeNode(old, 'replaceChild', 2);
    if (this._entries.indexOf(old) === -1)
      throw new DOMException(
        `Failed to execute 'replaceChild' on 'Node': The node to be replaced is not a child of this node.`,
        'NotFoundError'
      );
    /**
     * **The one insertion path that had no ancestor check.** `prepend`, `append`, `appendChild`,
     * `before` and `replaceWith` all route through `insertBefore` and inherit its guard; this does
     * not, so `root.replaceChild(root, child)` was accepted and built a tree containing itself.
     *
     * A cycle in the tree is worse than a misordered one: it is not a wrong answer, it is a structure
     * nothing downstream can walk. The nesting cap in `index.js` would eventually refuse the render,
     * naming recursion rather than the call that caused it.
     *
     * Found by fuzzing mutation *sequences* against jsdom — `ssr-tree-operations` covers this method
     * and could not see it, because the case needs a node and its own ancestor in one call.
     */
    let contains = node === (this as ContainerShim);
    for (let above = this._parent; above && !contains; above = above._parent) if (above === node) contains = true;
    if (contains)
      throw new DOMException(
        `Failed to execute 'replaceChild' on 'Node': The new child element contains the parent.`,
        'HierarchyRequestError'
      );
    /**
     * **Where `old` sits, captured before anything moves.** Detaching `node` can remove `old` from
     * this list — they are allowed to be the same node — and the `indexOf(old)` that followed then
     * returned `-1`, so `splice(-1, 1, …)` **replaced the last child instead**: `x.replaceChild(x, x)`
     * moved `x` to the end and destroyed whatever had been there.
     *
     * The spec makes replacing a node with itself a no-op, by the same step `insertBefore` needed —
     * "if referenceChild is node, then set referenceChild to node's next sibling". Third instance of
     * one root cause: this file treated a node and its own argument as necessarily different, and
     * every one of these operations allows them to be the same.
     */
    const at = this._entries.indexOf(old);
    /** Only a child kind has a parent to be detached from; a fragment's is always `null`. */
    if (node.nodeType !== 11 && isNode(node)) node._parent?._detach(node);
    /** Re-found after the detach: moving a node forwards within one parent shifts the index. */
    const index = this._entries.indexOf(old);
    if (old !== node) old._parent = null;
    if (index === -1) this._place(node, at, 0);
    else this._place(node, index, 1);
    return old;
  }
  /**
   * **Where each node sits relative to another**, as the spec's bit field. Two nodes with no common
   * root are `DISCONNECTED | IMPLEMENTATION_SPECIFIC` plus a direction the spec leaves to the
   * implementation, so only the disconnected bit is worth comparing across implementations.
   */
  compareDocumentPosition(other: NodeShim): number {
    mustBeNode(other, 'compareDocumentPosition', 1);
    if (other === this) return 0;
    if (this.contains(other)) return 16 + 4;
    if (other.contains?.(this)) return 8 + 2;
    const chain = (node: NodeShim): NodeShim[] => {
      const out: NodeShim[] = [];
      for (let current: NodeShim | null = node; current; current = current._parent) out.unshift(current);
      return out;
    };
    const mine = chain(this);
    const theirs = chain(other);
    if (mine[0] !== theirs[0]) return 1 + 32 + 2;
    let depth = 0;
    while (mine[depth] === theirs[depth]) depth++;
    /** The deepest common ancestor holds children, and the two nodes below it are among them. */
    const siblings = nodesOf(mine[depth - 1] as ContainerShim);
    return siblings.indexOf(mine[depth] as ChildShim) < siblings.indexOf(theirs[depth] as ChildShim) ? 4 : 2;
  }
  /** Remove a node from this container's entries without touching its own parent pointer. */
  _detach(node: ChildShim): void {
    const index = this._entries.indexOf(node);
    if (index !== -1) this._entries.splice(index, 1);
  }
  /**
   * **Absent until nodes were retained**, so `host.removeChild(kid)` was a `TypeError` — there was
   * nothing to remove, the child having been flattened into a string at append time.
   */
  removeChild<T extends ChildShim>(node: T): T {
    mustBeNode(node, 'removeChild', 1);
    const index = this._entries.indexOf(node);
    if (index === -1)
      throw new DOMException(
        `Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.`,
        'NotFoundError'
      );
    this._entries.splice(index, 1);
    node._parent = null;
    return node;
  }

  /**
   * What a node with no tree above or below it answers — shared, because an element and a shadow
   * root answer these identically and two copies is how they came to disagree in the first place.
   *
   * Every one is the truthful answer rather than a placeholder: a detached node has no parent, no
   * siblings and no box, and a browser returns exactly these. They are here because their
   * *absence* was a `TypeError` that took the whole render down — `this.parentElement && …` is
   * ordinary defensive code and it crashed.
   */
  get parentNode(): ContainerShim | null {
    return this._parent;
  }
  /** `null` when the parent is not an element — a shadow root is a parent and not an element. */
  get parentElement(): ElementShim | null {
    return (this._parent as DuckNode | null)?.openTag ? (this._parent as ElementShim) : null;
  }
  get firstChild(): ChildShim | null {
    return nodesOf(this)[0] ?? null;
  }
  get lastChild(): ChildShim | null {
    return nodesOf(this).at(-1) ?? null;
  }
  get lastElementChild(): ElementShim | null {
    return elementsOf(this).at(-1) ?? null;
  }
  /**
   * **The siblings are real now.** These answered `null` unconditionally, which was truthful while a
   * child was flattened into its parent's markup and became a lie the moment nodes were retained —
   * `element.nextSibling` on the middle of three children reported nothing at all. There are no text
   * nodes in this DOM, so the element-wise and node-wise spellings answer the same list.
   */
  get nextSibling(): ChildShim | null {
    return this._siblingAt(1);
  }
  get previousSibling(): ChildShim | null {
    return this._siblingAt(-1);
  }
  get nextElementSibling(): ElementShim | null {
    return this._siblingAt(1, elementsOf);
  }
  get previousElementSibling(): ElementShim | null {
    return this._siblingAt(-1, elementsOf);
  }
  /** Node-wise by default; handed `elementsOf`, it steps over everything that is not an element. */
  _siblingAt(step: number): ChildShim | null;
  _siblingAt(step: number, view: (container: ContainerShim) => ElementShim[]): ElementShim | null;
  _siblingAt(step: number, view: (container: ContainerShim) => ChildShim[] = nodesOf): ChildShim | null {
    if (!this._parent) return null;
    const siblings = view(this._parent);
    const index = (siblings as readonly unknown[]).indexOf(this);
    return index === -1 ? null : (siblings[index + step] ?? null);
  }
  /**
   * **The slot this node is projected into**, which needs the host's shadow root and the node's own
   * `slot` name — both of which are here. It answered `null` for every node, so a component asking
   * where its light DOM had landed was told "nowhere".
   */
  get assignedSlot(): ElementShim | null {
    /** Only an element has a `_shadowRoot`, and only an element child is read for its slot. */
    const root = (this._parent as ElementShim | null)?._shadowRoot;
    if (!root) return null;
    const name = slotNameOf(this as ContainerShim as ElementShim);
    return (
      root
        .querySelectorAll('slot')
        .find((slot: ElementShim) => (slot.getAttribute('name') ?? '') === name) ?? null
    );
  }
  get offsetParent(): null {
    return null;
  }
  get childElementCount(): number {
    return elementsOf(this).length;
  }
  hasChildNodes(): boolean {
    return nodesOf(this).length > 0;
  }
  get nodeValue(): null {
    return null;
  }
  get baseURI(): string {
    return globalThis.location?.href ?? '';
  }
  get namespaceURI(): string {
    return HTML_NS;
  }
  get prefix(): null {
    return null;
  }
  /** `null` before the environment exists, as its twin on the other node classes already answers. */
  get ownerDocument(): Document | null {
    return globalThis.document ?? null;
  }
  /**
   * **Walks the parent chain**, as the platform does. It compared identity only, so
   * `host.contains(child)` was `false` for a child the host plainly held — ordinary defensive code
   * reading as "this is not mine".
   */
  contains(node: NodeShim | null | undefined): boolean {
    required('contains', 1, arguments.length);
    if (node != null) mustBeNode(node, 'contains', 1);
    for (let current: NodeShim | null | undefined = node; current; current = current._parent)
      if (current === this) return true;
    return false;
  }
  /** The `ChildNode` trio, shared with text and comments through `insertAround`. */
  before(...nodes: Array<string | InsertableShim>): void {
    insertAround(this, nodes, 'before');
  }
  after(...nodes: Array<string | InsertableShim>): void {
    insertAround(this, nodes, 'after');
  }
  replaceWith(...nodes: Array<string | InsertableShim>): void {
    insertAround(this, nodes, 'replace');
  }
  isSameNode(node: unknown): boolean {
    if (node != null) mustBeNode(node, 'isSameNode', 1);
    return node === this;
  }
  /**
   * **Structural equality, not identity** — that is what `isSameNode` is for, and this answered the
   * same thing, so two elements built identically reported themselves different. The spec compares
   * type, name, attributes as a set, and children pairwise.
   */
  isEqualNode(node: DuckNode | null | undefined): boolean {
    if (node != null) mustBeNode(node, 'isEqualNode', 1);
    return equalNodes(this, node);
  }
  /**
   * **Merges adjacent text and drops the empty**, which is what it is for. It was a no-op because
   * there were no text nodes to merge — appending two of them left two entries a browser would have
   * joined into one, so `childNodes.length` disagreed after the most ordinary DOM building there is.
   */
  normalize(): void {
    parseChunks(this);
    /** A markup chunk is read for a `nodeType` it does not have, so it is typed as having none. */
    const merged: Array<ChildShim | MarkupChunk> = [];
    for (const entry of this._entries as Array<ChildShim | MarkupChunk>) {
      const previous = merged[merged.length - 1];
      if (entry?.nodeType === 3 && entry.data === '') continue;
      if (entry?.nodeType === 3 && previous?.nodeType === 3) {
        previous.data += entry.data;
        entry._parent = null;
        continue;
      }
      merged.push(entry);
    }
    this._entries = merged as EntryShim[];
    for (const entry of merged) if (isNode(entry) && entry.nodeType === 1) entry.normalize();
  }
  /**
   * The furthest ancestor, which is the shadow root for anything a component rendered into one —
   * unless `composed` is asked for, which keeps going out through the root's host as a browser does.
   *
   * **A component the server renders detached answers the root it is served in** (2026-11-21): every instance is
   * rendered on its own, so its furthest ancestor is itself, and a light component inside a served shadow root put its
   * styles in the page, which that root's content never sees. `buildInstance` records where the instance sits
   * (`_enclosing`: the shadow root of the host whose template holds it, or the one its parent sits in), so the walk
   * goes on from there exactly as it would through the parent a browser's tree has.
   */
  getRootNode(options?: { composed?: boolean }): ContainerShim {
    return rootOf(this, options?.composed === true);
  }
  /** Needs layout, which a string does not have; a browser with no box returns nothing either. */
  elementFromPoint(): null {
    return null;
  }
  elementsFromPoint(): ElementShim[] {
    return [];
  }
  getSelection(): null {
    return null;
  }
  /** `append` takes several nodes, and strings as text — the modern spelling of `appendChild`. */
  /**
   * A string is markup to escape and keep as a chunk. It used to go through `innerHTML +=`, which
   * now reads every retained node back into text and writes it as one chunk — flattening the tree
   * this class exists to keep. Pushing the chunk is the same bytes and keeps the nodes.
   */
  append(...nodes: Array<string | InsertableShim>): void {
    for (const node of nodes) {
      /** `(Node or DOMString)`: anything that is not a node is converted to a string — `append({})` is the text `[object Object]`. */
      if (!(node instanceof NodeBaseShim)) {
        notADocument(node, 'append');
        this._entries.push(escapeHtml(`${node}`));
        this._parsed = false;
      }
      else this.appendChild(node as InsertableShim);
    }
  }
  replaceChildren(...nodes: Array<string | InsertableShim>): void {
    this.innerHTML = '';
    this.append(...nodes);
  }
  /** Splices the entries rather than concatenating markup, for the reason `append` gives. */
  /**
   * **The restore has to survive a throw.** `append` can reject a node — an ancestor of `this` is a
   * `HierarchyRequestError` — and the children were already moved aside by then, so the final
   * `push` never ran and **every existing child was destroyed by a call that failed**.
   *
   * Measured against jsdom: `child.prepend(root)` throws on both, and afterwards jsdom still holds
   * the child's text while this held nothing. A failed operation that mutates is worse than one that
   * does the wrong thing, because the caller has already handled the error and moved on.
   *
   * `finally`, not a validity pre-pass: matching the spec exactly would mean checking every argument
   * before inserting any, so that a second bad node undoes a first good one. That difference is
   * narrower than this one and is left alone deliberately — what is fixed here is the destruction of
   * children that were never arguments.
   *
   * Found by fuzzing sequences of tree mutations against jsdom; the failing sequence ended
   * `prepend(n1, root)` and the loss showed up as a missing text node four operations later.
   */
  prepend(...nodes: Array<string | InsertableShim>): void {
    const existing = this._entries;
    this._entries = [];
    try {
      this.append(...nodes);
    } finally {
      /**
       * **Minus the arguments themselves.** Prepending a node that is ALREADY a child of this
       * element is a move-to-front, and `append`'s detach cannot see it: the child's entry sits
       * in this local array while `_entries` is swapped empty, so nothing was removed and pushing
       * `existing` back restored a second copy — `prepend(b)` on `[a,b,c]` answered `[b,a,b,c]`
       * where every engine answers `[b,a,c]`. Found by the virgin-seed tree fuzz (three sequences,
       * one signature, all ending in a same-parent prepend); every other move op detaches through
       * the live `_entries` and was already right. Strings are always kept — they are text
       * entries, never arguments' identities.
       */
      for (const entry of existing)
        if (typeof entry === 'string' || !nodes.includes(entry)) this._entries.push(entry);
    }
  }
  /**
   * **Answers from the node view**, which markup assigned as a string now has. Every query used to
   * return nothing whatever was asked, so a component branched the wrong way with nothing said.
   * A selector this DOM cannot answer honestly throws rather than answering `null` — see
   * `select.js`.
   */
  querySelector(selector: string): ElementShim | null {
    parseChunks(this);
    return select.querySelector(this, selector);
  }
  querySelectorAll(selector: string): CollectionShim<ElementShim> {
    parseChunks(this);
    return asCollection(select.querySelectorAll(this, selector));
  }
  /**
   * **The id compared as a string, never parsed as a selector** (the platform's rule). It was a `[id="…"]` selector with
   * only `"` escaped, so a backslash was read as a CSS escape: `a"b` was not found and `a\"]` threw, a crashed render
   * for an id from a slug or user content. An empty id names nothing, as in every engine.
   */
  getElementById(id: string): ElementShim | null {
    const wanted = `${id}`;
    return wanted === '' ? null : select.elementById(this, wanted);
  }
  /**
   * **Only retained nodes.** Every entry this DOM holds as an element *is* an element, so `children`
   * and `childNodes` answer the same list — there are no text nodes to separate them, and markup
   * kept as a string is not nodes at all (`nodesOf` says so).
   */
  get children(): CollectionShim<ElementShim> {
    return elementsOf(this);
  }
  get childNodes(): CollectionShim<ChildShim> {
    return asCollection(nodesOf(this));
  }
  get firstElementChild(): ElementShim | null {
    return elementsOf(this)[0] ?? null;
  }
}

/** A deep clone's children: markup chunks as they are, nodes cloned deep and re-parented to `to`. */
const cloneEntries = (from: ContainerShim, to: ContainerShim): void => {
  if (marked.has(from)) marked.add(to);
  for (const entry of from._entries) {
    if (typeof entry === 'string') to._entries.push(entry);
    else {
      const child = entry.cloneNode(true);
      child._parent = to;
      to._entries.push(child);
    }
  }
  to._parsed = from._parsed;
};

/**
 * A fragment is a container and nothing more.
 *
 * Its own class rather than a reused `ElementShim`, so `instanceof DocumentFragment` answers `false`
 * for an element — a check the renderer makes, and one that a shared class would have made true for
 * everything.
 */
export class FragmentShim extends ContainerShim {
  /**
   * **A template's content, or a clone of one: inert**, as the engines' content (it belongs to the template's inert
   * document, which has no custom-element registry), so a custom element parsed into it is never upgraded, until a
   * clone of it is connected. Read by `:disabled` / `:enabled`, for which only an upgraded custom element is a form
   * control (`select.ts`).
   */
  declare _inert?: true;
  get nodeType(): 11 {
    return 11;
  }
  get nodeName(): '#document-fragment' {
    return '#document-fragment';
  }
  /** A template's `content.cloneNode(true)` is how a component stamps it (2026-11-23): it had no clone at all. */
  cloneNode(deep: boolean = false): FragmentShim {
    const copy = new FragmentShim();
    if (this._inert) copy._inert = true;
    if (deep) cloneEntries(this, copy);
    return copy;
  }
}

/**
 * An element's attributes as served: ` name="value"` each, the value escaped. **The one rule** for every element the
 * serializer writes (`openTag`) and for a `<style>` a shadow root captures as a sheet, which leaves out the marker the
 * root writes itself (`skip`); two copies would let a later attribute rule reach one door and not the other.
 */
const attributeText = (attributes: Map<string, string>, skip?: string): string => {
  let out = '';
  for (const [name, value] of attributes) if (name !== skip) out += ` ${name}="${escapeHtml(value)}"`;
  return out;
};

/**
 * **`styleTags` for a root holding a sheet with attributes**, set on that root alone when it captures the first one
 * (`ShadowRootShim.appendChild`). Its own sheets are written here with their attributes, in order; the rest (the
 * adopted sheets) by the shared method, called with this root's own sheets set aside. The shared method is left
 * exactly as it was for every other root: reading an attribute list there, even one never made, cost a styled page's
 * steady render +1.2–1.8% (one marked sheet in each of 101 roots), where the same build without it read −0.03%. The
 * sheet tag is written here and there alike: a change to one is a change to both.
 */
function attributedStyleTags(this: ShadowRootShim): string {
  const styles = this._styles;
  const attributes = this._styleAttributes!;
  let tags = '';
  for (let i = 0; i < styles.length; i++) if (styles[i]) tags += `<style data-vm-sheet="styles"${attributes[i]}>${escapeStyleText(styles[i])}</style>`;
  /**
   * Set aside, not passed: the shared method takes nothing, so it stays base's code for every root. Safe because the
   * shared method only reads (`_styles`, `_adopted`) and calls nothing that reaches this root again; the `finally`
   * restores the list even if a sheet's text throws, so a second serialization of the root reads it whole.
   */
  this._styles = [];
  try {
    return tags + ShadowRootShim.prototype.styleTags.call(this);
  } finally {
    this._styles = styles;
  }
}

export class ShadowRootShim extends ContainerShim {
  declare mode: ShadowRootMode;
  declare _init: ShadowInit;
  declare _host: ElementShim | null;
  /** The text of the `<style>` elements appended here. */
  declare _styles: string[];
  /** Their attributes as written (`' media="print"'`, `''` for none), made only once one has any (`appendChild`). */
  declare _styleAttributes?: string[];
  declare _adopted?: StyleSheetShim[];
  constructor(init: ShadowInit) {
    super();
    this.mode = init.mode ?? 'open';
    this._init = init;
    /** Set by `attachShadow`; a shadow root's `host` is part of the contract the router reads. */
    this._host = null;
    this.innerHTML = '';
    this._styles = [];
  }
  /** `shadowrootmode` plus whatever else the root was opened with, as the parser expects them. */
  templateAttributes(): string {
    let out = ` shadowrootmode="${this.mode}"`;
    for (const [option, attribute] of SHADOW_ATTRIBUTES) if (this._init[option]) out += ` ${attribute}=""`;
    if (this._init.slotAssignment === 'manual') out += ' shadowrootslotassignment="manual"';
    return out;
  }
  /**
   * A `<style>` joins the stylesheet collection; anything else is content.
   *
   * Every append used to be treated as a stylesheet, on the assumption that only `adoptStyles`
   * would ever reach here. A component appending an element to its own shadow root — ordinary DOM
   * code — therefore had that element silently turned into CSS and its markup lost.
   */
  override appendChild<T extends InsertableShim>(node: T): T {
    if ((node as DuckNode)?.localName === 'style') {
      /**
       * **Served with its attributes** (2026-11-23): only its text was kept, so `media="print"` was dropped (print CSS
       * applied on screen) and so was `nonce` (a nonce-based policy blocked it), where the same style one level down kept
       * both. Written as every attribute is, less `data-vm-sheet`: that is the marker this root writes itself, and
       * `@verajs/styles` sets it on the element it appends. The list is made at the first style with any other
       * attribute, padded for the ones before it, so a root of plain or `@verajs/styles` sheets never makes one.
       */
      const style = node as unknown as ElementShim;
      const own = style._attributes;
      /**
       * None, or only the marker (every `@verajs/styles` sheet), is `''` without walking the list: walking it for each
       * sheet cost a cold render of 101 marked roots +1.15% (noise 0.57%).
       */
      const attributes = own.size === 0 || (own.size === 1 && own.has('data-vm-sheet')) ? '' : attributeText(own, 'data-vm-sheet');
      if (attributes !== '' || this._styleAttributes !== undefined) {
        if (this._styleAttributes === undefined) {
          this._styleAttributes = this._styles.map(() => '');
          this.styleTags = attributedStyleTags;
        }
        this._styleAttributes.push(attributes);
      }
      this._styles.push(style.innerHTML);
      return node;
    }
    return super.appendChild(node);
  }
  /** A shadow root's `host` is part of the contract `@verajs/router` reads. */
  get host(): ElementShim | null {
    return this._host;
  }
  /**
   * The options it was opened with, readable the way a browser exposes them.
   *
   * These are already serialized into the declarative template — they have to be, because
   * `attachShadow` reuses a declarative root and ignores the options it is handed. A component
   * that *reads* them back, to decide whether to manage focus itself, saw `undefined`.
   */
  get delegatesFocus(): boolean {
    return !!this._init.delegatesFocus;
  }
  get clonable(): boolean {
    return !!this._init.clonable;
  }
  get serializable(): boolean {
    return !!this._init.serializable;
  }
  get slotAssignment(): SlotAssignmentMode {
    return this._init.slotAssignment ?? 'named';
  }
  get nodeType(): 11 {
    return 11;
  }
  get nodeName(): '#document-fragment' {
    return '#document-fragment';
  }
  /** Nothing is focused on a server, and nothing is in a top layer. */
  get activeElement(): null {
    return null;
  }
  get fullscreenElement(): null {
    return null;
  }
  get pointerLockElement(): null {
    return null;
  }
  get pictureInPictureElement(): null {
    return null;
  }
  /** `<style>` elements appended here; the constructed ones are `adoptedStyleSheets`. */
  get styleSheets(): StyleSheetShim[] {
    return this._styles.map((cssText) => Object.assign(new StyleSheetShim(), { cssText }));
  }
  /** A shadow root's text is its content's text, and setting it replaces the content. */
  get textContent(): string {
    return textOf(this);
  }
  set textContent(value: unknown) {
    this.innerHTML = escapeHtml(value);
  }
  /**
   * Constructed sheets land here; serialized alongside string styles.
   *
   * **Checked, because the platform checks.** A browser raises `TypeError` for a value that is not
   * a sequence and for an entry that is not a `CSSStyleSheet`, and taking anything meant that
   * `root.adoptedStyleSheets = sheet` — the single missing `[…]`, and the most likely way to get
   * this wrong — was accepted here and threw in the browser, after the server had already rendered.
   */
  set adoptedStyleSheets(sheets: unknown) {
    /** Any iterable of sheets, as the platform takes — see `toSheetSequence`; kept as an array of its own. */
    this._adopted = toSheetSequence(sheets);
  }
  get adoptedStyleSheets(): StyleSheetShim[] {
    return this._adopted ?? [];
  }
  /**
   * The `<style>` tags, kept separate from the content.
   *
   * They used to be concatenated here and the whole string handed to the nested-component scan,
   * which then read the stylesheet as markup: CSS containing a registered tag name — a
   * `content: "<some-comp>"` is enough — had that component **rendered inside the stylesheet**.
   * A scan for elements has no business reading a raw-text element.
   */
  styleTags(): string {
    /**
     * **Text first, adopted sheets last — because that is the order the browser cascades them in.**
     *
     * A shadow root's own `<style>` elements are its tree-order sheets, and `adoptedStyleSheets`
     * apply *after* them: measured in Chromium, a constructed rule beats an identical-specificity
     * rule from a `<style>` in the same root no matter which appears first in the markup. Here both
     * are `<style>` elements, so the cascade is document order and whichever is written last wins.
     *
     * Emitting sheets first therefore inverted it. `static styles = [sheet, '.plain { … }']` — a
     * legal shape this package serializes on purpose — had the string win on the server and lose in
     * the browser, so the page changed appearance as it hydrated, in the one direction nothing
     * compares: markup, node identity and property values all matched.
     *
     * **A light child's block is marked `light`** (2026-11-21): `@verajs/styles` hoists a light component's
     * `@scope (tag)` block into the shadow root that holds it, as a sheet carrying its `_$veraLight$` key (a protocol
     * member: a string, so every copy of the module sees it). The client's hoist replaces exactly that served block
     * with its adopted sheet, and the shell's own `data-vm-sheet="styles"` is never confused with it: one shared marker
     * left the client a second copy of every light block, and a shell could read a light block as its own.
     *
     * Plain loops, no array built: this runs once per served shadow root (101 times per render of a 100-row page),
     * and the two maps, the spread and the mapped copy it replaced built four arrays per root for one string.
     */
    let tags = '';
    const styles = this._styles;
    /** A root holding a sheet with attributes serves its own sheets in `attributedStyleTags`, which then calls this. */
    for (let i = 0; i < styles.length; i++) if (styles[i]) tags += `<style data-vm-sheet="styles">${escapeStyleText(styles[i])}</style>`;
    const adopted = this._adopted;
    if (adopted !== undefined) {
      for (let i = 0; i < adopted.length; i++) {
        const sheet = adopted[i];
        if (!sheet.cssText) continue;
        const kind = (sheet as unknown as Record<string, unknown>)[LIGHT_SHEET] === true ? 'light' : 'styles';
        tags += `<style data-vm-sheet="${kind}">${escapeStyleText(sheet.cssText)}</style>`;
      }
    }
    return tags;
  }
}

/**
 * Properties that are a **view of an attribute**, and the attribute each one reflects.
 *
 * `this.id = 'x'`, `this.className = 'a b'`, `this.ariaLabel = 'Close'`, `this.hidden = true` are
 * all ordinary component code, and every one of them was a plain property here: the assignment
 * stuck to the object and never reached the markup, so the server and the client disagreed about
 * the element's own attributes. Generated from a table rather than written out, because there are
 * sixty of them and the ARIA half is pure repetition — the list is the specification, and adding
 * one is adding a name.
 *
 * `booleans` are present/absent (`hidden`), the rest carry their value. `role` and the `aria-*`
 * family are ordinary string reflections; `tabIndex` is a number that still round-trips as text.
 */
const dashedAria = (name: string): string => `aria-${name.slice(4).toLowerCase()}`;

/** Plain strings: the attribute's value, or `''` when it is absent. */
const REFLECTED = {
  id: 'id',
  className: 'class',
  title: 'title',
  lang: 'lang',
  dir: 'dir',
  slot: 'slot',
  nonce: 'nonce',
  accessKey: 'accesskey',
  role: 'role',
  autocorrect: 'autocorrect',
};

/** The reflected strings declared `DOMString?`: absent they answer `null` rather than `''`, and `null` takes the attribute off. */
const NULLABLE_REFLECTED = new Set(['role', 'popover']);

/**
 * **Enumerated reflections answer a *state*, not the attribute's text.** `inputmode="bogus"` reads
 * back as `''` in every engine, not `'bogus'`, and an absent attribute has its own answer that is
 * often different again — `autocapitalize` is `''` when missing and `'sentences'` when invalid. The
 * markup is unaffected either way (the attribute is stored verbatim, which is also what the engines
 * do), so this is only visible to a component that *reads* the property server-side — and that is
 * exactly the divergence that surfaces later as a hydration mismatch with nothing left to explain it.
 *
 * Every value here was measured on Chromium, Firefox and WebKit rather than read off a spec; all
 * three agree on all of it. `tests/browser/reflected-enumerations.test.js` records the measurement.
 * Two deliberate omissions:
 *
 * - **`spellcheck` is not here** — the engines genuinely disagree (an invalid value reads `true` in
 *   Chromium and WebKit, `false` in Firefox), so there is no single answer to match.
 * - **`autocorrect` is not here** for the same reason: Chromium does not implement it at all, and
 *   Firefox and WebKit answer a boolean rather than a string.
 *
 * `popover: 'hint'` is treated as known because the spec and two engines say so; WebKit does not
 * implement that state yet and clamps it to `'manual'`. Following the majority is the lesser wrong,
 * and it cannot affect markup.
 */
const ENUMERATED: Readonly<Record<string, EnumeratedReflection>> = {
  popover: [['auto', 'manual', 'hint'], null, 'manual'],
  autocapitalize: [['none', 'off', 'on', 'sentences', 'words', 'characters'], '', 'sentences'],
  enterKeyHint: [['enter', 'done', 'go', 'next', 'previous', 'search', 'send'], '', ''],
  inputMode: [['none', 'text', 'tel', 'url', 'email', 'numeric', 'decimal', 'search'], '', ''],
  writingSuggestions: [['true', 'false'], 'true', 'true'],
  virtualKeyboardPolicy: [['auto', 'manual'], '', ''],
};

/** The attribute each of them reflects. */
const ENUMERATED_ATTRIBUTES = {
  popover: 'popover',
  autocapitalize: 'autocapitalize',
  enterKeyHint: 'enterkeyhint',
  inputMode: 'inputmode',
  writingSuggestions: 'writingsuggestions',
  virtualKeyboardPolicy: 'virtualkeyboardpolicy',
};

/** `contentEditable` is enumerated too, and is the only one whose setter validates. */
const CONTENT_EDITABLE_STATES = ['true', 'false', 'plaintext-only'];

/** Present or absent. */
const REFLECTED_PRESENCE = { autofocus: 'autofocus', inert: 'inert' };

/**
 * A boolean in JavaScript, the words `true`/`false` in the markup — **each with its own default**,
 * because they do not share one. With the attribute absent a browser reports `draggable` as `false`
 * and `spellcheck` as `true`. One shared rule gave both `true`, so `draggable` was wrong on every
 * element that had not set it, and `spellcheck` was right by accident.
 */
const REFLECTED_TRUE_FALSE: BooleanTable = { draggable: ['draggable', false], spellcheck: ['spellcheck', true] };

/** The one that spells its booleans differently. */
const REFLECTED_YES_NO: BooleanTable = { translate: 'translate' };

/** A number in JavaScript, its digits in the markup. */
const REFLECTED_NUMBERS = { tabIndex: 'tabindex' };

/**
 * The tags that are focusable without a `tabindex`, and so report `tabIndex === 0` rather than `-1`.
 *
 * `tabIndex` had no default at all — every element answered `0`, which says "in the tab order" about
 * a `<div>` that is not in it. `element.tabIndex < 0` is the ordinary way to ask whether something
 * can be focused, so the server answered the opposite of the browser for the common case.
 *
 * `a` and `area` need an `href` to be focusable, and `audio`/`video` need `controls`. jsdom reports
 * `0` for a bare `<a>`, so a differential run against it will flag that one cell — the browsers are
 * right and jsdom is loose, which is the usual direction.
 */
const FOCUSABLE = new Set(['button', 'input', 'select', 'textarea', 'details', 'iframe', 'summary']);
const CONDITIONALLY_FOCUSABLE: Readonly<Record<string, string>> = {
  a: 'href',
  area: 'href',
  audio: 'controls',
  video: 'controls',
};

/**
 * `Node`'s numeric constants, and the measurements a box that was never laid out reports.
 *
 * Zero is what a browser returns for a detached element, so these are accurate rather than
 * convenient. `currentCSSZoom` is 1 for the same reason.
 */
export const NODE_CONSTANTS = {
  ELEMENT_NODE: 1,
  ATTRIBUTE_NODE: 2,
  TEXT_NODE: 3,
  CDATA_SECTION_NODE: 4,
  ENTITY_REFERENCE_NODE: 5,
  ENTITY_NODE: 6,
  PROCESSING_INSTRUCTION_NODE: 7,
  COMMENT_NODE: 8,
  DOCUMENT_NODE: 9,
  DOCUMENT_TYPE_NODE: 10,
  DOCUMENT_FRAGMENT_NODE: 11,
  NOTATION_NODE: 12,
  DOCUMENT_POSITION_DISCONNECTED: 1,
  DOCUMENT_POSITION_PRECEDING: 2,
  DOCUMENT_POSITION_FOLLOWING: 4,
  DOCUMENT_POSITION_CONTAINS: 8,
  DOCUMENT_POSITION_CONTAINED_BY: 16,
  DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC: 32,
};

const LAYOUT_ZEROS = [
  'clientWidth', 'clientHeight', 'clientLeft', 'clientTop',
  'offsetWidth', 'offsetHeight', 'offsetLeft', 'offsetTop',
  'scrollWidth', 'scrollHeight', 'scrollLeftMax', 'scrollTopMax',
];

/** Installs the generated accessors onto the shim's prototype. */
const defineReflections = (Shim: typeof ElementShim): void => {
  for (const name of LAYOUT_ZEROS) Object.defineProperty(Shim.prototype, name, { value: 0, writable: true, configurable: true });
  /** Scroll offsets are writable and read back, which is what a scroll-restoring component does. */
  for (const name of ['scrollLeft', 'scrollTop'])
    Object.defineProperty(Shim.prototype, name, { value: 0, writable: true, configurable: true });
  Object.defineProperty(Shim.prototype, 'currentCSSZoom', { value: 1, configurable: true });
  /**
   * **It follows the `contentEditable` *state*, not the attribute's text.** Comparing the raw
   * attribute to `'true'` answered `false` for `plaintext-only`, for an empty attribute and for
   * `TRUE` — all three of which are editable in Chromium and Firefox whether the element is in the
   * document or not, and in WebKit once it is.
   *
   * WebKit's answer for a *detached* element is unstable — it flips depending on whether an
   * attached editable element happens to exist elsewhere in the document — so it is not evidence
   * about the mapping. The mapping itself is unanimous.
   */
  Object.defineProperty(Shim.prototype, 'isContentEditable', {
    get(this: { readonly contentEditable: string }) {
      const state = this.contentEditable;
      return state === 'true' || state === 'plaintext-only';
    },
    configurable: true,
  });
  for (const [property, attribute] of Object.entries(REFLECTED)) {
    Object.defineProperty(Shim.prototype, property, {
      get(this: ElementShim) {
        /**
         * **`role` and `popover` are nullable and the rest are not.** Both are declared `DOMString?`,
         * so a browser answers `null` when the attribute is absent where `id` and `title` answer
         * `''`. Returning `''` for `role` made `element.role === null` false on every element that
         * had never been given one — a test a component writes to mean "this has no explicit role".
         */
        return this.getAttribute(attribute) ?? (NULLABLE_REFLECTED.has(property) ? null : '');
      },
      set(this: ElementShim, value: unknown) {
        if (value == null && NULLABLE_REFLECTED.has(property)) this.removeAttribute(attribute);
        else this.setAttribute(attribute, value);
      },
      configurable: true,
    });
  }
  /**
   * **`hidden` has a third state**: `'until-found'` hides an element find-in-page may still open. Written as plain
   * `hidden` it was closed to that until the client corrected it. Anything else is present or absent.
   */
  Object.defineProperty(Shim.prototype, 'hidden', {
    get(this: ElementShim) {
      const written = this.getAttribute('hidden');
      return written !== null && (asciiLower(written) === 'until-found' ? 'until-found' : true);
    },
    set(this: ElementShim, value: unknown) {
      if (!value) this.removeAttribute('hidden');
      else this.setAttribute('hidden', typeof value === 'string' && asciiLower(value) === 'until-found' ? 'until-found' : '');
    },
    configurable: true,
  });
  for (const [property, attribute] of Object.entries(ENUMERATED_ATTRIBUTES)) {
    const [known, missing, invalid] = ENUMERATED[property];
    Object.defineProperty(Shim.prototype, property, {
      get(this: ElementShim) {
        const raw = this.getAttribute(attribute);
        if (raw === null) return missing;
        /** Enumerated attributes are ASCII case-insensitive and the getter answers canonically. */
        const state = asciiLower(raw);
        return known.includes(state) ? state : invalid;
      },
      /** The setter writes what it is given; only the getter maps to a state. */
      set(this: ElementShim, value: unknown) {
        if (value == null && NULLABLE_REFLECTED.has(property)) this.removeAttribute(attribute);
        else this.setAttribute(attribute, value);
      },
      configurable: true,
    });
  }
  /**
   * **`contentEditable` is the one whose setter validates.** Every engine throws a `SyntaxError`
   * for a value outside the three states, lowercases what it accepts, and treats `'inherit'` as
   * "remove the attribute" rather than a value to write. An empty string throws — it is not the
   * same as `'inherit'`, though the attribute *being* empty reads back as `'true'`.
   */
  Object.defineProperty(Shim.prototype, 'contentEditable', {
    get(this: ElementShim) {
      const raw = this.getAttribute('contenteditable');
      if (raw === null) return 'inherit';
      const state = asciiLower(raw);
      if (state === '') return 'true';
      return CONTENT_EDITABLE_STATES.includes(state) ? state : 'inherit';
    },
    set(this: ElementShim, value: unknown) {
      const state = asciiLower(`${value}`);
      if (state === 'inherit') {
        this.removeAttribute('contenteditable');
        return;
      }
      if (!CONTENT_EDITABLE_STATES.includes(state))
        throw new DOMException(
          `Failed to set the 'contentEditable' property on 'HTMLElement': The value provided ` +
            `('${value}') is not one of 'true', 'false', 'plaintext-only' or 'inherit'.`,
          'SyntaxError'
        );
      this.setAttribute('contenteditable', state);
    },
    configurable: true,
  });
  for (const [property, attribute] of Object.entries(REFLECTED_PRESENCE)) {
    Object.defineProperty(Shim.prototype, property, {
      get(this: ElementShim) {
        return this.hasAttribute(attribute);
      },
      set(this: ElementShim, value: unknown) {
        if (value) this.setAttribute(attribute, '');
        else this.removeAttribute(attribute);
      },
      configurable: true,
    });
  }
  for (const [words, table] of [
    [['true', 'false'], REFLECTED_TRUE_FALSE],
    [['yes', 'no'], REFLECTED_YES_NO],
  ] as ReadonlyArray<readonly [words: readonly [string, string], table: BooleanTable]>) {
    for (const [property, entry] of Object.entries(table)) {
      /** `['attribute', default]` where the default differs per property; a bare string means `true`. */
      const [attribute, fallback] = Array.isArray(entry) ? entry : [entry, true];
      Object.defineProperty(Shim.prototype, property, {
        get(this: ElementShim) {
          const written = this.getAttribute(attribute);
          return written === null ? fallback : written !== words[1];
        },
        set(this: ElementShim, value: unknown) {
          this.setAttribute(attribute, value ? words[0] : words[1]);
        },
        configurable: true,
      });
    }
  }
  for (const [property, attribute] of Object.entries(REFLECTED_NUMBERS)) {
    Object.defineProperty(Shim.prototype, property, {
      get(this: ElementShim) {
        const written = this.getAttribute(attribute);
        if (written !== null) return Number(written);
        const conditional = CONDITIONALLY_FOCUSABLE[this.localName];
        return FOCUSABLE.has(this.localName) || (conditional && this.hasAttribute(conditional)) ? 0 : -1;
      },
      set(this: ElementShim, value: unknown) {
        this.setAttribute(attribute, Number(value));
      },
      configurable: true,
    });
  }
  for (const property of ARIA_PROPERTIES) {
    const attribute = dashedAria(property);
    Object.defineProperty(Shim.prototype, property, {
      get(this: ElementShim) {
        return this.getAttribute(attribute);
      },
      set(this: ElementShim, value: unknown) {
        if (value == null) this.removeAttribute(attribute);
        else this.setAttribute(attribute, value);
      },
      configurable: true,
    });
  }
};

/**
 * The ARIA reflection family, named once. Each is `aria-` plus the rest, lowercased —
 * `ariaValueMax` is `aria-valuemax` — with no exceptions in the set a component uses.
 */
const ARIA_PROPERTIES = [
  'ariaAtomic', 'ariaAutoComplete', 'ariaBrailleLabel', 'ariaBrailleRoleDescription', 'ariaBusy',
  'ariaChecked', 'ariaColCount', 'ariaColIndex',
  'ariaColIndexText', 'ariaColSpan', 'ariaCurrent', 'ariaDescription', 'ariaDisabled',
  'ariaExpanded', 'ariaHasPopup', 'ariaHidden', 'ariaInvalid', 'ariaKeyShortcuts', 'ariaLabel',
  'ariaLevel', 'ariaLive', 'ariaModal', 'ariaMultiLine', 'ariaMultiSelectable', 'ariaOrientation',
  'ariaPlaceholder', 'ariaPosInSet', 'ariaPressed', 'ariaReadOnly', 'ariaRelevant', 'ariaRequired',
  'ariaRoleDescription', 'ariaRowCount', 'ariaRowIndex', 'ariaRowIndexText', 'ariaRowSpan',
  'ariaSelected', 'ariaSetSize', 'ariaSort', 'ariaValueMax', 'ariaValueMin', 'ariaValueNow',
  'ariaValueText',
];

/**
 * A component's own `attributeChangedCallback`, when it declared one.
 *
 * Read through a cast rather than declared as a field: a field in this base class would be an own
 * property set to `undefined`, which shadows the subclass's method and silently switches observed
 * attributes back off — the very thing this exists to deliver.
 */
const observerOf = (element: ElementShim): AttributeObserver | undefined =>
  (element as { attributeChangedCallback?: AttributeObserver }).attributeChangedCallback;

export class ElementShim extends ContainerShim {
  declare _ns: string;
  declare localName: string;
  declare _attributes: Map<string, string>;
  declare _shadowRoot: ShadowRootShim | null;
  declare _sourceOpenTag: string | null;
  declare _sourceCloseTag: string | null;
  /** The component's `observedAttributes`, read at `upgrade`. */
  declare _observed?: readonly string[];
  declare _upgraded?: boolean;
  /** Set by `renderComponent` once this instance has rendered. */
  declare _rendered?: boolean;
  /** For a component instance the server renders detached: the shadow root it is served in, else null (`getRootNode`). */
  declare _enclosing?: ShadowRootShim | null;
  /** An HTML `<template>`'s content once read, and its markup until then (`templateElement`); absent on every other element. */
  declare _content?: FragmentShim;
  declare _raw?: string;
  /**
   * **Whether this component's tag stands on or under `data-vd-untrusted` in the markup it was rendered from**, which its
   * own detached tree cannot say. Read across a package boundary, by `@verajs/directives`' server pass, so its name is
   * never mangled. Written by the render alone, as a read-only property of a covered instance (`buildInstance`): with a
   * getter and no setter here, assigning it throws on every other element, so no prop can set it or clear it.
   */
  get _$covered$(): boolean {
    return false;
  }
  constructor(localName: string = '', namespaceURI: string = HTML_NS, made?: typeof MADE) {
    super();
    /**
     * **`Illegal constructor`, as in every engine, unless this DOM is the one creating it** (2026-10-09): `new
     * HTMLElement()`, `new HTMLElement('div')` and `new X()` for a class never defined all constructed here. Only a
     * DEFINED class may be constructed directly — `new.target` exactly, so a subclass of a defined class is refused too.
     */
    if (made !== MADE) {
      /**
       * **A component has its name while it is constructed**, as in every engine: set after the constructor returned, it
       * read `''` there, so `internals = this.attachInternals()`, the standard form control, was refused as no component's.
       */
      const name = constructible.get(new.target);
      if (name === undefined) throw new TypeError('Illegal constructor');
      localName = name;
    }
    this._ns = namespaceURI;
    this.localName = localName;
    this.isConnected = true;
    this._attributes = new Map();
    this.innerHTML = '';
    this._shadowRoot = null;
    /**
     * The bytes this element's own tags were parsed from, when it came from markup rather than
     * `createElement`. Declared here so every element has the same shape — and so a type-checker
     * knows about a field the parser is what assigns.
     */
    this._sourceOpenTag = null;
    this._sourceCloseTag = null;
  }
  override get namespaceURI(): string {
    return this._ns;
  }
  /**
   * An attribute name as this element stores it.
   *
   * A browser lower-cases the name inside `setAttribute` on an HTML element, so `setAttribute('Data-Flag', '1')`
   * and `getAttribute('data-flag')` are the *same* attribute. Storing the name as written made them two,
   * and a component that set one spelling and read another got `null` on the server and `'1'` in the
   * browser — a lifecycle divergence with no symptom until the two renders disagreed. Worse, an
   * attribute handed in as `{ 'User-ID': … }` never matched an `observedAttributes` entry, so
   * `attributeChangedCallback` simply did not fire.
   */
  _name(name: unknown): string {
    /**
     * **Template coercion, not `String()`** — the difference is a symbol, which `String()` answers
     * `'Symbol(s)'` for and which every engine refuses with a `TypeError` (recorded across all
     * three in `tests/browser/dom-string-coercion.test.js`). Being the lenient one server-side
     * only moves the failure to the client with the context stripped off.
     */
    return this._ns === HTML_NS ? asciiLower(`${name}`) : `${name}`;
  }
  /**
   * **`mode: 'closed'` means `element.shadowRoot` is `null`** — that is the entire difference between
   * the two modes, and it was not honored: a closed root was handed straight back, so a component
   * guarding on `this.shadowRoot` took the branch the browser will not, and anything holding the
   * element could reach inside a root the platform hides. The root is kept on `_shadowRoot`, because
   * it still has to be serialized — declarative shadow DOM expresses `closed` perfectly well
   * (`<template shadowrootmode="closed">`) and the client's parser re-creates it just as hidden.
   */
  get shadowRoot(): ShadowRootShim | null {
    return this._shadowRoot?.mode === 'closed' ? null : this._shadowRoot;
  }
  /**
   * Both refusals are the platform's. `mode` is a required member, and an element that already has
   * a root raises `NotSupportedError` rather than getting a second one — which matters here because
   * silently replacing the first root discards everything rendered into it, on the server only.
   * `@verajs/core` already guards against calling this twice *because* the browser throws; the shim
   * accepting it meant the server was the one place that guard was not being checked.
   */
  attachShadow(init: ShadowInit = {}): ShadowRootShim {
    if (init.mode !== 'open' && init.mode !== 'closed')
      throw new TypeError("Failed to execute 'attachShadow' on 'Element': Failed to read the 'mode' property from 'ShadowRootInit': Required member is undefined.");
    /**
     * Only a custom element or one of the platform's listed hosts takes a root (2026-11-23): every engine raises
     * `NotSupportedError` for an `<a>`, an `<input>` or an SVG element, and a root served on one is a template the
     * parser leaves as it is. A defined class is asked first: it is every component's case, and one under construction
     * has no name yet.
     */
    if (!constructible.has(this.constructor) && (this._ns !== HTML_NS || !(SHADOW_HOSTS.has(this.localName) || validName(this.localName))))
      throw new DOMException(
        `Failed to execute 'attachShadow' on 'Element': This element does not support attachShadow`,
        'NotSupportedError'
      );
    if (this._shadowRoot)
      throw new DOMException(
        "Failed to execute 'attachShadow' on 'Element': Shadow root cannot be created on a host which already hosts a shadow tree.",
        'NotSupportedError'
      );
    this._shadowRoot = new ShadowRootShim(init);
    this._shadowRoot._host = this;
    return this._shadowRoot;
  }
  getAttribute(name: string): string | null {
    name = this._name(name);
    return this._attributes.has(name) ? this._attributes.get(name)! : null;
  }
  setAttribute(name: string, value: unknown): void {
    if (refusedOnRoot(this)) return;
    name = this._name(name);
    /**
     * **A name the platform refuses is refused here**, because the alternative is worse than a
     * throw: `setAttribute('a b', v)` wrote `a b="v"` into the tag, which a parser reads back as
     * *two* attributes, so the server and the client disagreed about the element's own attributes
     * and the browser threw `InvalidCharacterError` on the same call anyway.
     */
    if (name === '' || UNUSABLE_IN_A_NAME.test(name))
      throw new DOMException(
        `Failed to execute 'setAttribute' on 'Element': '${name}' is not a valid attribute name.`,
        'InvalidCharacterError'
      );
    const previous = this.getAttribute(name);
    this._attributes.set(name, `${value}`);
    this._attributeChanged(name, previous);
  }
  hasAttribute(name: string): boolean {
    return this._attributes.has(this._name(name));
  }
  /**
   * `force` decides, and when the attribute is already in the wanted state **nothing happens** —
   * no write, no callback. This used to reset the value to `''` on `toggleAttribute(name, true)`
   * for an attribute that was already there, which silently erased it.
   */
  toggleAttribute(name: string, force?: boolean): boolean {
    if (refusedOnRoot(this)) return this.hasAttribute(name);
    name = this._name(name);
    if (name === '' || UNUSABLE_IN_A_NAME.test(name))
      throw new DOMException(
        `Failed to execute 'toggleAttribute' on 'Element': '${name}' is not a valid attribute name.`,
        'InvalidCharacterError'
      );
    const present = this._attributes.has(name);
    const wanted = force ?? !present;
    if (wanted === present) return wanted;
    /** The OLD value, read before the change: it was read after the delete, so a removal reported `null` -> `null`. */
    const old = this.getAttribute(name);
    if (wanted) this._attributes.set(name, '');
    else this._attributes.delete(name);
    this._attributeChanged(name, old);
    return wanted;
  }

  /**
   * Upgrade, the way the parser does it: `attributeChangedCallback` fires once per **present**
   * observed attribute, before `connectedCallback`, with a `null` old value.
   *
   * It never fired at all on the server. `attributeChangedCallback` is the only reactive-attribute
   * mechanism a plain custom element has, so a component that derives its state there rendered
   * its *initial* state into the page and then corrected itself on the client — a hydration
   * mismatch on every such component, and a flash of the wrong content for anyone without JS.
   */
  upgrade(): void {
    this._observed = (this.constructor as { observedAttributes?: string[] }).observedAttributes;
    this._upgraded = true;
    const changed = observerOf(this);
    if (!this._observed || !changed) return;
    for (const name of this._observed) {
      const value = this.getAttribute(name);
      if (value !== null) changed.call(this, name, null, value);
    }
  }

  /**
   * And it keeps firing afterwards, because a browser does: a component that changes its own
   * attribute during a render sees the callback on the client and must see it here.
   *
   * Guarded on `_upgraded` first, which is the common case for the renderer's attribute writes —
   * an element mid-upgrade has no observers yet, and one that observes nothing never reaches the
   * `includes`.
   */
  _attributeChanged(name: string, previous: string | null): void {
    /**
     * **A written element stops being its source text.** A parsed element serves the bytes it came
     * from so a parse can reproduce the page exactly; the moment an attribute changes, those bytes
     * are stale and canonical output takes over. Every write — `setAttribute`, `removeAttribute`,
     * `toggleAttribute` — arrives here, which is why this is the only place it has to be said.
     */
    this._sourceOpenTag = null;
    if (!this._upgraded || !this._observed?.includes(name)) return;
    /**
     * Fired even when the value did not change, because a browser does: `setAttribute` runs the
     * attribute-change steps unconditionally. Only a *no-op* — removing what was not there,
     * toggling to the state it is already in — is silent, and those never reach here.
     */
    observerOf(this)?.call(this, name, previous, this.getAttribute(name));
  }
  /** Enough of a `NamedNodeMap` to iterate, which is what component code does with it. */
  /**
   * An array rather than a live `NamedNodeMap` — already a recorded difference, since there is
   * nothing to be live over in a single render pass. **The map's own methods are on it**, though:
   * `attributes.getNamedItem('x')` is how a good deal of existing code reads an attribute, and it
   * was simply missing, so that code got a `TypeError` on the server and worked in a browser.
   */
  get attributes(): NamedNodeMapShim {
    return namedNodeMap(this);
  }
  getAttributeNames(): string[] {
    const names = [...this._attributes.keys()];
    return this._attributes.has(INSTANCE_ATTRIBUTE) ? names.filter(shown) : names;
  }

  /**
   * `this.dataset.x = 'y'` and `this.style.color = 'red'` both change the markup, so both write
   * through to the attribute they are a view of. A plain object would accept the assignment and
   * lose it.
   */
  get dataset(): ReturnType<typeof datasetView> {
    return datasetView(this);
  }
  get style(): ReturnType<typeof styleView> {
    return styleView(this);
  }
  /**
   * The platform's `style` is `[SameObject, PutForwards=cssText]` — `el.style = 'color: red'`
   * assigns THROUGH to `cssText` in every engine (and in jsdom, the regression net). The shim
   * declared only the getter, so the ordinary spelling threw `Cannot set property` server-side:
   * a component-prop delivery of `.style` was refused as read-only while the client accepted and
   * reflected it — the exact server/client divergence the differential rule exists to catch.
   * `[LegacyNullToEmptyString]` rides the same IDL attribute, so `null` means `''`.
   */
  set style(value: unknown) {
    styleView(this).cssText = value === null ? '' : `${value}`;
  }
  removeAttribute(name: string): void {
    if (refusedOnRoot(this)) return;
    name = this._name(name);
    if (!this._attributes.has(name)) return;
    const previous = this.getAttribute(name);
    this._attributes.delete(name);
    this._attributeChanged(name, previous);
  }

  /**
   * The rest of the surface an ordinary custom element reaches for.
   *
   * The shim was built as "the smallest DOM core's server path touches", which is the wrong bar:
   * the code that runs here is *user* code, and a component that emits an event, reads its
   * `tagName`, or adds a class in `connectedCallback` is doing nothing unusual. Each of these threw
   * a `TypeError` that took the whole render down — measured: `dispatchEvent`, `ownerDocument`,
   * `tagName`, `children`, `classList`, `closest` and `getRootNode`, all of them.
   *
   * They answer the way a detached, childless element would, because that is what this is.
   *
   * `tagName` is upper case for HTML alone: an SVG element says `svg` and `linearGradient`, as in every engine.
   */
  get tagName(): string {
    return this._ns === HTML_NS ? asciiUpper(this.localName) : this.localName;
  }
  get nodeType(): 1 {
    return 1;
  }
  get nodeName(): string {
    return this.tagName;
  }
  /** Walks the real parent chain, which exists now that children are nodes. */
  closest(selector: string): ElementShim | null {
    return select.closest(this, selector);
  }
  matches(selector: string): boolean {
    return select.matches(this, selector);
  }
  /**
   * **A no-op until nodes were retained** — an appended child had been flattened into its parent's
   * markup, so there was no parent to ask and nothing to take out. It silently left the element on
   * the page.
   */
  remove(): void {
    this._parent?.removeChild(this);
  }
  /**
   * Backed by the `class` attribute, so a class added during `connectedCallback` reaches the
   * markup — which it now can, because the opening tag is written from these attributes rather
   * than copied from the source text.
   */
  get classList(): ReturnType<typeof tokenListView> {
    return tokenListView(this, 'class');
  }
  /** `[PutForwards=value]`, for the same reason as `part`. */
  set classList(value: unknown) {
    this.setAttribute('class', value);
  }

  /**
   * What a **detached, childless** element answers.
   *
   * Every one of these is the truthful answer for this element, not a placeholder: an element with
   * no parent has no siblings and no parent, an element outside a document has no box, and a
   * childless one contains nothing. A browser returns exactly these values for a detached element.
   * They are here because their *absence* was a `TypeError` that took the whole render down —
   * `this.parentElement && …` is ordinary defensive code and it crashed.
   */

  /** No layout on a server, and none for a detached element in a browser either. */
  getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) };
  }
  getClientRects(): never[] {
    return [];
  }
  checkVisibility(): boolean {
    return false;
  }
  /**
   * **The collection queries answer from the tree.** Each returned an empty array whatever the tree
   * held — the same placeholder shape `querySelector` had, and just as silent. They are live
   * `HTMLCollection`s in a browser and plain arrays here, a deliberate difference recorded in the
   * README: there is nothing to be live *over* while a render is a single pass. (That comment said
   * "already recorded" while the README said nothing about it — the difference is written down now,
   * along with the `item()`/`namedItem()` half of it that was a side effect rather than a decision.)
   *
   * The name is folded for an HTML element alone, so `linearGradient` finds the SVG one.
   */
  getElementsByTagName(name: string): ElementShim[] {
    parseChunks(this);
    const exact = `${name}`;
    const folded = asciiLower(exact);
    return select.descendantsOf(this).filter((element) => exact === '*' || element.localName === (element._ns === HTML_NS ? folded : exact));
  }
  getElementsByTagNameNS(namespace: string | null, name: string): ElementShim[] {
    parseChunks(this);
    const ns = namespace === undefined || namespace === '' ? null : namespace;
    const exact = `${name}`;
    return select.descendantsOf(this).filter((element) => (exact === '*' || element.localName === exact) && (ns === '*' || element.namespaceURI === ns));
  }
  getElementsByClassName(names: string): ElementShim[] {
    parseChunks(this);
    const wanted = `${names}`.split(/\s+/u).filter(Boolean);
    if (!wanted.length) return [];
    return select.descendantsOf(this).filter((element) => {
      const has = (element.getAttribute('class') ?? '').split(/\s+/u);
      return wanted.every((one) => has.includes(one));
    });
  }
  /**
   * Namespaces collapse to the plain attribute methods. This DOM serializes HTML, where an
   * `xml:lang` or `xlink:href` is one attribute with a colon in its name — which is how the
   * serializer already treats it, and how the markup reads it back.
   */
  getAttributeNS(_namespace: string | null, name: string): string | null {
    return this.getAttribute(name);
  }
  setAttributeNS(namespace: string | null, name: string, value: unknown): void {
    /**
     * The qualified name is validated against its namespace (2026-11-23), as every engine does: a prefix needs a
     * namespace, `xml:` is the XML namespace's and `xmlns` the XMLNS one's (`NamespaceError` otherwise).
     */
    const qualified = `${name}`;
    const colon = qualified.indexOf(':');
    const prefix = colon === -1 ? null : qualified.slice(0, colon);
    const ns = namespace === '' ? null : namespace;
    if (
      (prefix !== null && ns === null) ||
      (prefix === 'xml' && ns !== XML_NS) ||
      ((prefix === 'xmlns' || qualified === 'xmlns') !== (ns === XMLNS_NS))
    )
      throw new DOMException(`Failed to execute 'setAttributeNS' on 'Element': '${qualified}' is not valid in this namespace.`, 'NamespaceError');
    this.setAttribute(name, value);
  }
  hasAttributeNS(_namespace: string | null, name: string): boolean {
    return this.hasAttribute(name);
  }
  removeAttributeNS(_namespace: string | null, name: string): void {
    this.removeAttribute(name);
  }
  hasAttributes(): boolean {
    return this._attributes.size > Number(this._attributes.has(INSTANCE_ATTRIBUTE));
  }
  getAttributeNode(name: string): AttributeNodeShim | null {
    return this.hasAttribute(name) ? { name, value: this.getAttribute(name) } : null;
  }
  getAttributeNodeNS(_namespace: string | null, name: string): AttributeNodeShim | null {
    return this.getAttributeNode(name);
  }
  setAttributeNode(node: AttributeNodeShim): null {
    this.setAttribute(node.name, node.value);
    return null;
  }
  setAttributeNodeNS(node: AttributeNodeShim): null {
    return this.setAttributeNode(node);
  }
  removeAttributeNode<T extends AttributeNodeShim>(node: T): T {
    this.removeAttribute(node.name);
    return node;
  }
  /** Aliases of `matches` the engines still carry. */
  webkitMatchesSelector(selector: string): boolean {
    return this.matches(selector);
  }
  mozMatchesSelector(selector: string): boolean {
    return this.matches(selector);
  }
  /**
   * Interaction, which a server has none of — but the calls are ordinary and must not throw.
   *
   * `click()` is the exception: it *dispatches an event*, and now that listeners are real, a
   * component that clicks itself to seed its own state gets the same result on both sides.
   */
  focus(): void {}
  blur(): void {}
  click(): void {
    this.dispatchEvent(new globalThis.Event('click', { bubbles: true, cancelable: true, composed: true }));
  }
  scrollIntoView(): void {}
  scroll(): void {}
  scrollTo(): void {}
  scrollBy(): void {}

  /**
   * All four positions. `beforebegin`/`afterend` used to be refused outright on the claim that
   * this element has no parent — true for a component root, and FALSE for everything inside one:
   * `_parent` is live for any nested element (the `outerHTML` setter below runs on it), so a
   * component doing `this.querySelector(…).insertAdjacentHTML('afterend', …)` worked in the
   * browser and took the whole server render down. The two positions now splice into the parent's
   * entries exactly as `outerHTML=` does, and only a genuine orphan refuses — with the platform's
   * own answer, `NoModificationAllowedError`, measured on jsdom and Chromium (the spec raises it
   * for a null or Document parent; a bare `Error` here was a second divergence inside the first).
   *
   * **A markup sink, deliberately** (CODE-PRINCIPLES #8). It writes what it is given, exactly as
   * the DOM's own `insertAdjacentHTML` does, because a component calling it has already decided
   * that: the same call on the client is the same sink, and a server that escaped where the browser
   * does not would render one page and hydrate into another. `insertAdjacentText` escapes, which is
   * the difference between the two methods and the one to reach for with anything from a request.
   */
  insertAdjacentHTML(position: string, markup: unknown): void {
    const where = asciiLower(`${position}`);
    if (where === 'afterbegin' || where === 'beforeend') {
      if (where === 'afterbegin') this._entries.unshift(storeMarkup(this, `${markup}`));
      else this._entries.push(storeMarkup(this, `${markup}`));
      /** New markup has not been looked at yet. */
      this._parsed = false;
    }
    else if (where !== 'beforebegin' && where !== 'afterend')
      throw new DOMException(
        `Failed to execute 'insertAdjacentHTML' on 'Element': The value provided ` +
          `('${position}') is not one of 'beforeBegin', 'afterBegin', 'beforeEnd', or 'afterEnd'.`,
        'SyntaxError'
      );
    else {
      const parent = this._parent;
      if (!parent)
        throw new DOMException(
          `Failed to execute 'insertAdjacentHTML' on 'Element': The element has no parent.`,
          'NoModificationAllowedError'
        );
      const index = parent._entries.indexOf(this);
      parent._entries.splice(where === 'beforebegin' ? index : index + 1, 0, storeMarkup(parent, `${markup}`));
      parent._parsed = false;
    }
  }
  insertAdjacentText(position: string, text: unknown): void {
    this.insertAdjacentHTML(position, escapeHtml(text));
  }
  /**
   * **The element itself is placed**, taken out of where it was. A copy of its markup was: an element moved this way
   * was served twice, what was set on it afterwards was lost, and a component lost what it had been given. `null` with
   * nothing placed beside an element that has no parent, as the platform answers.
   */
  insertAdjacentElement<T extends ElementShim>(position: string, element: T): T | null {
    if (!(element instanceof ElementShim))
      throw new TypeError(`Failed to execute 'insertAdjacentElement' on 'Element': parameter 2 is not of type 'Element'.`);
    const where = asciiLower(`${position}`);
    if (where === 'afterbegin') return this.insertBefore(element, this.firstChild);
    if (where === 'beforeend') return this.appendChild(element);
    if (where !== 'beforebegin' && where !== 'afterend')
      throw new DOMException(
        `Failed to execute 'insertAdjacentElement' on 'Element': The value provided ` +
          `('${position}') is not one of 'beforeBegin', 'afterBegin', 'beforeEnd', or 'afterEnd'.`,
        'SyntaxError'
      );
    return this._parent && this._parent.insertBefore(element, where === 'beforebegin' ? (this as ChildShim) : this.nextSibling);
  }
  /** The element's own markup, which the serializer builds anyway. */
  get outerHTML(): string {
    return unmarked(serializeElement(this));
  }
  /**
   * **Replaces this element in its parent with the given markup.** Assigning it used to be a
   * `TypeError` — there was no setter — so `element.outerHTML = '<p>x</p>'`, an ordinary way to swap
   * a node out, did nothing on the server and worked in the browser.
   *
   * **With no parent it returns silently**, which is what the spec says and what all three engines
   * do — measured, because the obvious guess was a `NoModificationAllowedError` and that is wrong:
   * the spec raises it only when the parent is a *Document*, not when there is no parent at all.
   */
  set outerHTML(markup: unknown) {
    const parent = this._parent;
    if (!parent) return;
    parent._entries.splice(parent._entries.indexOf(this), 1, storeMarkup(parent, `${markup}`));
    parent._parsed = false;
    this._parent = null;
  }
  get innerText(): string {
    return this.textContent;
  }
  /**
   * **A line break becomes a `<br>`, which is the whole difference from `textContent`.** Every
   * engine splits the assigned string on `\r\n`, `\r` and `\n` and joins the escaped pieces with
   * `<br>`; assigning through `textContent` instead left a literal newline, which collapses to a
   * single space when the page is laid out. So a component that set `innerText` rendered its lines
   * run together on the server and correctly broken on the client — a visible difference in the
   * markup itself, not merely in what a property reads back.
   *
   * Measured on Chromium, Firefox and WebKit, attached and detached, in
   * `tests/browser/inner-text.test.js`.
   */
  set innerText(value: unknown) {
    /** `[LegacyNullToEmptyString]`: `null` is no text, where `undefined` is the word. */
    this.innerHTML = (value === null ? '' : `${value}`).split(/\r\n|[\r\n]/u).map(escapeHtml).join('<br>');
  }
  /** `part` is a token list over the `part` attribute, exactly as `classList` is over `class`. */
  get part(): ReturnType<typeof tokenListView> {
    return tokenListView(this, 'part');
  }
  /**
   * **Assignable, because the IDL says `[PutForwards=value]`.** Both `part` and `classList` are
   * declared that way, so `element.part = 'a b'` is a legal operation in every engine and writes
   * the attribute. A getter with no setter made it a `TypeError` here instead — a server that
   * refuses what the browser performs, which is the same failure as being too permissive with the
   * direction reversed.
   */
  set part(value: unknown) {
    this.setAttribute('part', value);
  }

  /**
   * Form-associated custom elements.
   *
   * `attachInternals()` not existing meant `static formAssociated = true` — the standard way to
   * write a custom form control — threw during `connectedCallback` and took the page with it. None
   * of what internals carry reaches markup (form value, validity and implicit ARIA are all
   * internal state), so this is inert by design rather than by omission: the component runs, and
   * the client's real internals take over on hydration.
   */
  attachInternals(): InternalsShim {
    /**
     * **Only a custom element has internals.** Every engine raises `NotSupportedError` for a plain
     * element, because `ElementInternals` is the mechanism by which a *defined* element joins a form
     * — there is nothing for a `<div>` to attach. Allowing it here meant a call that cannot work in
     * a browser worked on the server, which is the leniency this DOM exists not to have.
     */
    if (!registry.has(this.localName))
      throw new DOMException(
        `Failed to execute 'attachInternals' on 'HTMLElement': Unable to attach ElementInternals to non-custom elements.`,
        'NotSupportedError'
      );
    /** A second call raises `NotSupportedError` in every engine; returning the first set hid that. */
    if (internals.has(this))
      throw new DOMException(
        `Failed to execute 'attachInternals' on 'HTMLElement': ElementInternals for the specified element was already attached.`,
        'NotSupportedError'
      );
    const root = (): ShadowRootShim | null => this._shadowRoot;
    internals.set(this, {
      /** Read when asked: attached in the constructor, internals come before the root does. */
      get shadowRoot() {
        return root();
      },
      form: null,
      labels: [],
      willValidate: true,
      validity: { valid: true },
      validationMessage: '',
      states: new Set(),
      setFormValue: () => {},
      setValidity: () => {},
      checkValidity: () => true,
      reportValidity: () => true,
    });
    return internals.get(this)!;
  }

  /**
   * The element's own opening tag, written from the attributes it holds **now**.
   *
   * Copying the source text instead meant everything a component did to itself during
   * `connectedCallback` was thrown away: `setAttribute('role', 'button')`, a class, an `aria-*` —
   * present on the client after hydration, absent in the server markup, so the two disagreed on
   * every one.
   */
  /**
   * **A copy that shares nothing.** The reason this was out of scope was that a copy sharing the
   * markup string would alias it; entries are an array now, so a deep clone copies them. The source
   * text rides along, so a cloned subtree still reproduces the markup it was parsed from.
   */
  cloneNode(deep: boolean = false): ElementShim {
    const copy = createElement(this.localName, this._ns);
    /**
     * A copy is never the prepared instance (2026-11-24): it carried the marker, so a clone kept past its render showed
     * the per-process name, and inside one it was a second node claiming the original's pickup. Skipped as it is
     * copied, never set and removed, so a component's attribute callback never sees it, and a marked element's copy
     * drops the source text the marker was parsed in, as a written element does. `importNode` clones through here.
     */
    for (const [name, value] of this._attributes) if (name !== INSTANCE_ATTRIBUTE) copy._attributes.set(name, value);
    copy._sourceOpenTag = this._attributes.has(INSTANCE_ATTRIBUTE) ? null : this._sourceOpenTag;
    copy._sourceCloseTag = this._sourceCloseTag;
    if (!deep) return copy;
    cloneEntries(this, copy);
    return copy;
  }
  /** This element's own markup, end tag included — the call every node kind answers. */
  /**
   * A `<slot>` shows the host's children that name it; see `assignedTo`.
   *
   * **Getters returning `undefined` off a slot**, because these live on `HTMLSlotElement` and this
   * DOM has one element class. Defining them as plain methods put them on every element, where
   * `typeof element.assignedNodes === 'function'` — the ordinary way to ask "is this a slot" —
   * answered yes for a `<div>`. Being present where the platform has nothing is the same kind of
   * divergence as answering wrongly, and it is the one a feature check walks straight into.
   */
  get assignedNodes(): ((options?: { flatten?: boolean }) => ChildShim[]) | undefined {
    if (this.localName !== 'slot') return undefined;
    return (options) => assignedTo(this, options);
  }
  get assignedElements(): ((options?: { flatten?: boolean }) => ElementShim[]) | undefined {
    if (this.localName !== 'slot') return undefined;
    return (options) => assignedTo(this, options).filter((node) => node.nodeType === 1);
  }
  markup(): string {
    return serializeElement(this);
  }
  openTag(): string {
    /**
     * **The bytes it was parsed from**, until something writes to it. That is what lets a parsed
     * tree reproduce its own markup exactly — quoting style, entity spelling, attribute order and
     * interior whitespace included — instead of normalizing the page as a side effect of somebody
     * reading `children`.
     */
    if (this._sourceOpenTag) return this._sourceOpenTag;
    return `<${this.localName}${attributeText(this._attributes)}>`;
  }

  /**
   * Tags stripped and the escaping undone, so what goes in comes back out.
   *
   * Reading back what `textContent` had just written returned `&#60;b&#62;` for `<b>` — the setter
   * escapes and the getter did not decode, so the round trip a component may reasonably rely on was
   * broken. Only the numeric references the setter emits need undoing; anything else in there came
   * from author markup and is text as written.
   */
  get textContent(): string {
    return textOf(this);
  }
  /**
   * Escaped for an ordinary element, stored as-is for a raw-text one.
   *
   * `@verajs/styles` sets a `<style>` element's `textContent` to the stylesheet, and escaping it
   * turned every `>` into `&#62;` and every `"` into `&#34;`. A browser does not decode those inside
   * `<style>`, so a component with `static styles = '.a > .b { … }'` shipped a broken stylesheet —
   * every child selector, every attribute selector, every `content: "…"`. The client never had it:
   * there, `textContent` sets real text and the serializer of a raw-text element emits it verbatim.
   */
  /**
   * **`null` and `undefined` are the empty string, not their own names.** `textContent` is a
   * nullable `DOMString` with `[LegacyNullToEmptyString]`, and WebIDL converts `undefined` to `null`
   * for a nullable type — so both erase the content in every engine. This wrote the text `null`,
   * which meant `this.textContent = maybeMissing` put the word on the page server-side and nothing
   * client-side: a hydration mismatch produced by ordinary defensive code.
   */
  set textContent(value: unknown) {
    const text = value == null ? '' : value;
    // HTML's alone, as the class's other rules (2026-11-18). Not independently observable: an SVG <style>'s text written
    // either way serializes the same once TextShim.markup escapes it as text, so this keeps one consistent rule and is
    // not a tested barrier of its own (tests/ssr-foreign-names.test.mjs).
    if (RAW_TEXT_ELEMENTS.has(this.localName) && this._ns === HTML_NS) this._replaceWithText(`${text}`);
    else this.innerHTML = escapeHtml(text);
  }
}

/**
 * `document.createElement('my-comp')` builds **the component**, not a blank element.
 *
 * A browser upgrades a known tag as it creates it, so the class's constructor runs and its field
 * initializers are in place before anyone touches the element. This returned a bare `ElementShim`,
 * so a component created imperatively had none of its own state, and `instanceof` said no.
 */
/**
 * A fresh element carrying the properties its tag actually has — `input.disabled`, `a.href` — as
 * well as the ones every element shares. See `reflections.js`; without this an assignment to an
 * element-specific property became a plain JavaScript property that reached no markup at all.
 *
 * Only HTML elements get one. An SVG element's properties are a different interface again, and
 * guessing at them is what this whole file exists not to do.
 */
const build = (name: string, namespaceURI: string = HTML_NS): ElementShim => {
  const Element = namespaceURI === HTML_NS ? (name === 'template' ? templateElement() : interfaceFor(name, ElementShim)) : ElementShim;
  return new Element(name, namespaceURI, MADE);
};
/**
 * A `<head>` or `<body>` holding a whole page's parsed `markup`, for `parsePage` (page.ts), or null when the parser
 * declines it. As in `parseChunks`, a parsed tag constructs no component; unlike there, the parse need not reproduce its
 * bytes, which the page keeps. No instance marker to record: the page belongs to no render, whose end would strip it.
 */
export const parsedPart = (name: 'head' | 'body', markup: string): ElementShim | null => {
  const element = createElement(name);
  if (markup === '') return element;
  const parsed = parseFragment(markup, {
    element: (tag: string, namespaceURI?: string) => build(tag, namespaceURI),
    text: (data: string) => new TextShim(data),
    comment: (data: string) => new CommentShim(data),
  });
  if (!parsed) return null;
  for (const node of parsed) if (typeof node !== 'string') node._parent = element;
  element._entries = parsed;
  element._parsed = true;
  return element;
};

/**
 * **A settled render's write to the document's `<html>` or `<body>` is refused** (2026-11-25), as `document.title`'s
 * is: work a render left running (a timed-out continuation, a timer) would otherwise set what the next request's
 * components read (`lang`, a body flag). The node is compared with the two roots the document was made with, handed in
 * once by `installShims` with its `stale`: two pointer compares per write. Reading the live roots instead (a global
 * load and two getters at every `setAttribute`) cost attribute-heavy renders 1–3.4%, measured, Node, 2026-11-25. The
 * originals are enough: a settled render cannot replace a root (the accessors refuse it), and a root a render put in
 * place in time is replaced by the original when it ends, so a late write to it reaches nothing a later render reads.
 * The roots stay ordinary elements: a class of their own made every walk that met them polymorphic (`getElementById`
 * over 2000 ids +27%, measured, Node, 2026-11-25).
 */
let staleRender: () => boolean = () => false;
let htmlRoot: ElementShim | undefined;
let bodyRoot: ElementShim | undefined;
export const guardRoots = (stale: () => boolean, html: ElementShim, body: ElementShim): void => {
  staleRender = stale;
  htmlRoot = html;
  bodyRoot = body;
};
const refusedOnRoot = (node: ElementShim): boolean => (node === bodyRoot || node === htmlRoot) && staleRender();

/**
 * **An HTML `<template>`'s markup is its CONTENT, a fragment of its own, never its children** (2026-11-23), as in
 * Chromium, Firefox, WebKit and jsdom: `children` and `childNodes` are empty, a query on the template finds nothing
 * inside it, and `content` holds what was parsed, for `content.cloneNode(true)`, the way a component stamps one. This
 * DOM kept the interior as the template's children and had no `content`, so `template.querySelector('p')` found what
 * no engine finds and `template.content.cloneNode(true)` threw on the server. A node appended to the template itself is
 * its child, which the serialization leaves out, as the engines' does. Built on first use, from the reflecting interface
 * (`shadowRootMode` and the rest); a custom element is never a `<template>`.
 *
 * **The content is made when it is first read** (`_raw` until then): content is inert, so a parse, a serialization
 * and a clone carry the markup as the string it came as, and only `content` builds the fragment, whose markup is then
 * parsed when a node of it is asked for, as any chunk is (a nested template inside it the same way). A fragment per
 * template at parse time cost the first rounds of a template-heavy parse about 1% (Node A/B, 2026-11-23).
 */
let TemplateElement: typeof ElementShim | undefined;
const templateElement = (): typeof ElementShim =>
  (TemplateElement ??= class extends interfaceFor('template', ElementShim) {
    get content(): FragmentShim {
      if (this._content === undefined) {
        const content = new FragmentShim();
        content._inert = true;
        if (this._raw) content._entries.push(this._raw);
        if (marked.has(this)) marked.add(content);
        this._raw = undefined;
        this._content = content;
      }
      return this._content;
    }
    override get innerHTML(): string {
      return unmarked(this.markedHTML());
    }
    override markedHTML(): string {
      return this._content === undefined ? (this._raw ?? '') : this._content.markedHTML();
    }
    /** `[LegacyNullToEmptyString]`, as every element's; the element constructor writes `''` here first. */
    override set innerHTML(markup: unknown) {
      if (this._content === undefined) this._raw = storeMarkup(this, markup === null ? '' : `${markup}`);
      else this._content.innerHTML = markup;
    }
    override cloneNode(deep: boolean = false): ElementShim {
      const copy = super.cloneNode(deep);
      if (deep) {
        /** A recorded template's copy is already recorded: `super.cloneNode` ran `cloneEntries`, which records it. */
        if (this._content === undefined) copy._raw = this._raw;
        else cloneEntries(this._content, (copy as unknown as { content: FragmentShim }).content);
      }
      return copy;
    }
  });

export const createElement = (localName: unknown, namespaceURI: string = HTML_NS): ElementShim => {
  const name = namespaceURI === HTML_NS ? asciiLower(`${localName}`) : `${localName}`;
  /**
   * **A tag name that cannot be written is refused**, as it is in every engine. Accepting one meant
   * `createElement('a b')` serialized `<a b>` — an element `a` with an empty attribute `b` once a
   * parser sees it — and `createElement('')` produced `<>`. Both render markup no browser would
   * have produced from the same call, which is the one thing this DOM exists not to do.
   */
  const first = name.charCodeAt(0);
  if (name === '' || UNUSABLE_IN_A_TAG.test(name) || (!(first >= 97 && first <= 122) && !(first >= 65 && first <= 90) && !OTHER_START.test(name)))
    throw new DOMException(
      `Failed to execute 'createElement' on 'Document': The tag name provided ('${name}') is not a valid name.`,
      'InvalidCharacterError'
    );
  const Component = registry.get(name);
  if (!Component) return build(name, namespaceURI);
  /** Constructed against the installed globals, so a component's `HTMLElement` base is `ElementShim`. */
  const element = new Component() as unknown as ElementShim;
  element.localName = name;
  element._ns = namespaceURI;
  return element;
};

/**
 * `prefix` and 128 random bits in hex, a name nothing outside this process can guess. By `getRandomValues`: `randomUUID` is
 * there only in a secure context, and a worker of a sandboxed frame is not one, so the package threw at import there.
 */
export const randomName = (prefix: string): string =>
  prefix + Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * The marker's **name** carries a per-process random token, because the markup it is written into is
 * not all ours.
 *
 * `children` and the string form of `attributes` are raw markup by design, so a caller passing
 * request data through either hands an attacker a way to write attributes into this document. With a
 * fixed name, injected markup could claim a component's prepared instance — and win, because it is
 * already in the markup when the real one is appended, and the scan reads in order. Demonstrated: an
 * injected `<x-y vera-ssr-instance="1">` rendered with the parent's data while the parent's own
 * child fell back to defaults. A name nothing outside this module can guess closes it, and
 * `renderComponent` also refuses a marker whose instance is not the tag being rendered.
 *
 * Import-time rather than per-render: an attacker cannot read either, and the output never contains
 * the marker, so nothing observable depends on it.
 */
export const INSTANCE_ATTRIBUTE = randomName('vera-ssr-');

/** Every instance marker as written into markup. */
const MARKERS = new RegExp(` ${INSTANCE_ATTRIBUTE}="\\d+"`, 'g');
/**
 * **Markup with the instance markers left out**, which is what code reading the DOM gets (2026-11-23): the marker is
 * the render's own handle, and a component that read a child's `outerHTML` or `getAttributeNames()` and wrote it out
 * (a show-source or debug component) served the per-process name whose secrecy keeps injected markup from claiming a
 * prepared instance. A browser's element has no such attribute either. The render's own reads take `markedHTML`, and
 * the page's end sweep is this too. Only while a marker is live (`marked` is not empty): a render's end takes every
 * marker off wherever it was stored (`clearPending`), so between renders no string holds one and a read is the plain
 * one. Asking
 * the markup instead (`includes` on every read) cost a 50 KB read about 1 µs where it had cost nothing, and a page
 * render about 4.5% (measured, Node, 2026-11-25).
 */
export const unmarked = (markup: string): string => (marked.size === 0 ? markup : markup.replaceAll(MARKERS, ''));
/**
 * **Every string a container stores as markup passes here** (2026-11-25), so a stamped marker is recorded where it
 * lands and the render's end can take it off; `tests/ssr-marker-stores.test.mjs` refuses a markup store that bypasses
 * it. Outside a render that stamps, one size read.
 */
const storeMarkup = (container: ContainerShim, markup: string): string => {
  if (marked.size !== 0 && markup.includes(INSTANCE_ATTRIBUTE)) marked.add(container);
  return markup;
};
/** A recorded holder without its markers: its stored markup, its raw text, its own attribute. */
const strip = (holder: ContainerShim): void => {
  const entries = holder._entries;
  let changed = false;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (typeof entry === 'string' && entry.includes(INSTANCE_ATTRIBUTE)) {
      entries[i] = entry.replaceAll(MARKERS, '');
      changed = true;
    }
  }
  /** New text has not been looked at, as every markup write says. */
  if (changed) holder._parsed = false;
  const raw = (holder as unknown as { _raw?: string })._raw;
  if (typeof raw === 'string' && raw.includes(INSTANCE_ATTRIBUTE)) (holder as unknown as { _raw: string })._raw = raw.replaceAll(MARKERS, '');
  if ((holder as ElementShim)._attributes?.has(INSTANCE_ATTRIBUTE)) (holder as ElementShim).removeAttribute(INSTANCE_ATTRIBUTE);
};
/**
 * The nodes a parse of recorded markup made: each that carries the marker, or holds marked text, is recorded too, so
 * one detached and kept past the render is still found at its end.
 */
const recordParsed = (nodes: ReadonlyArray<EntryShim>): void => {
  for (const node of nodes) {
    if (typeof node === 'string' || node.nodeType !== 1) continue;
    const element = node as ElementShim;
    if (element._attributes.has(INSTANCE_ATTRIBUTE)) marked.add(element);
    for (const entry of element._entries) if (typeof entry === 'string' && entry.includes(INSTANCE_ATTRIBUTE)) marked.add(element);
    const raw = (element as unknown as { _raw?: string })._raw;
    if (typeof raw === 'string' && raw.includes(INSTANCE_ATTRIBUTE)) marked.add(element);
    recordParsed(element._entries);
  }
};
/** An attribute name code reading the DOM sees: every one but the instance marker. */
const shown = (name: string): boolean => name !== INSTANCE_ATTRIBUTE;

/**
 * Marks `node` as a prepared instance and returns its id, so the nested-component scan renders THIS
 * instance rather than a fresh copy built from its markup. Two callers, one discipline:
 * `appendChild` below, for an element a component built itself, and the template serializer, for a
 * component tag whose property bindings it is delivering — both stamp the node (so the scan's pickup
 * can unregister it by the attribute) and both rely on the unguessable name above. The first stamp of a render also
 * records its node in `marked`, which is all the one-read gate needs (a marker is live), and the render's end strips
 * every pending instance itself; recording each of them cost a page stamping 100 children about 2% of its cold
 * renders (measured, Node, 2026-11-25).
 *
 * @returns the instance id, for the caller that writes markup itself
 */
export const markPending = (node: ElementShim): string => {
  const id = String(++instanceCount);
  node.setAttribute(INSTANCE_ATTRIBUTE, id);
  pendingInstances.set(id, node);
  if (marked.size === 0) marked.add(node);
  return id;
};

/** How many instance ids have been handed out, so a caller can tell which stamps one call made (see `releaseSince`). */
export const stampCount = (): number => instanceCount;

/**
 * **The stamps made after `since` are released**: each instance comes off the pending map and loses its marker, and
 * the markup that carried them comes back without them. For `serializeTemplate` called on its own: nothing scans its
 * output, so a stamp there could never be picked up, and it carried the per-process name to whoever holds the markup.
 * The markup loses every marker, not only those ids: the only stamps a lone call's output can hold are its own, since
 * code reading the DOM gets unmarked text and a value interpolated into a template is escaped.
 */
export const releaseSince = (since: number, markup: string): string => {
  for (let id = since + 1; id <= instanceCount; id++) {
    const key = String(id);
    const node = pendingInstances.get(key);
    if (node !== undefined) {
      node.removeAttribute(INSTANCE_ATTRIBUTE);
      pendingInstances.delete(key);
    }
  }
  return markup.replaceAll(MARKERS, '');
};

/**
 * **Every marker this render made comes off, and the records empty**, as a render begins and as it ends (2026-11-24,
 * 2026-11-25): each pending instance loses its marker, and each recorded holder (see `marked`) its stored marked
 * text, raw text and attribute; nothing recorded means nothing pending either, so nothing to do. An instance left pending past its render was claimed by a later render's scan when that
 * render placed it, serving the earlier request's data in the later page, and the map kept every such node alive;
 * marked text left in a light host, a copy or a parsed node showed the name to a later render.
 */
export const clearPending = (): void => {
  if (marked.size === 0) return;
  for (const node of pendingInstances.values()) node.removeAttribute(INSTANCE_ATTRIBUTE);
  for (const holder of marked) strip(holder);
  pendingInstances.clear();
  marked.clear();
};

/**
 * Installed once, here, because both are properties of *every* node of their kind rather than of any
 * one of them — and generating them beats sixty hand-written accessors that go stale.
 */
defineReflections(ElementShim);
/** `Node`'s constants are on every node, so they go on the shared base — text and comments included. */
Object.assign(NodeBaseShim.prototype, NODE_CONSTANTS);
/**
 * **And on the interface object itself.** WebIDL puts a constant on both the prototype and the
 * constructor, so `node.nodeType === Node.TEXT_NODE` is the ordinary spelling — and `Node` is this
 * class (`shim.js` assigns it). The constants reached instances and not the constructor, so that
 * comparison was against `undefined` and quietly false for every node.
 */
Object.assign(NodeBaseShim, NODE_CONSTANTS);
/**
 * **What `String(node)` says** — the interface's name, as every engine answers (`[object Text]`), where it said
 * `[object EventTarget]` for every node. The kinds with one interface each; an element's depends on its tag (a measured
 * table, not a guess — still open), so elements keep the base answer for now.
 */
for (const [Kind, tag] of [[NodeBaseShim, 'Node'], [CharacterDataShim, 'CharacterData'], [TextShim, 'Text'], [CommentShim, 'Comment'], [FragmentShim, 'DocumentFragment'], [ShadowRootShim, 'ShadowRoot']] as const)
  Object.defineProperty(Kind.prototype, Symbol.toStringTag, { value: tag, configurable: true });
