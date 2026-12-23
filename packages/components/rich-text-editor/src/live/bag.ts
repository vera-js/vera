/**
 * **What is the page's own, on its way in and to the screen.** An element of the page's text that becomes a node or a mark hands it what the schema does not name
 * (`own`, one attribute beside the plugin's), and the editor shows the few of those that change how a text looks.
 *
 * **Only the page's text fills one.** The reader puts each element of it in a map, and a rule looks the element up there: one from a paste, or one the browser made
 * where a person typed, is never in it. A paste has one more way in, the nodes' attributes that ProseMirror reads from the paste's own `data-pm-slice`: so every bag in
 * a pasted slice is emptied (`bagless`), whatever put it there.
 */
import { Fragment, Slice } from 'prosemirror-model';
import type { Attrs, DOMOutputSpec, Mark, Node as ProseNode, TagParseRule } from 'prosemirror-model';
import { WORDS, isBetween, isKeepable, isShown, joined } from './own.js';
import type { Keeps, Own, Pair } from './own.js';

type Found = { readonly attributes: readonly Pair[]; readonly before?: string };
/** Every element of the page's text, by itself. */
export type Page = WeakMap<Element, Found>;

const BLANK = /^[\t\n\f\r ]*$/;
const NONE: readonly Pair[] = [];
const PLAIN: Found = { attributes: NONE };
const BARE: Own = { bare: true, attributes: NONE };

/** What stands before each top block and after the last one, where it is not what the editor writes there anyway: a new line between two, and nothing at the ends. */
export const betweenOf = (body: HTMLElement): { before: ReadonlyMap<Node, string>; after: string } => {
  const before = new Map<Node, string>();
  let run = '';
  let usual = '';
  for (let node = body.firstChild; node !== null; node = node.nextSibling) {
    if (node.nodeType === 8) run += `<!--${(node as Comment).data}-->`;
    else if (node.nodeType === 3 && BLANK.test((node as Text).data)) run += (node as Text).data;
    else {
      if (run !== '' && run !== usual && isBetween(run)) before.set(node, run);
      run = '';
      usual = '\n';
    }
  }
  return { before, after: isBetween(run) ? run : '' };
};

/** Notes an element of the page's text; an attribute that is refused goes from it, and its name to `refused`. */
export const noting = (page: Page, before: ReadonlyMap<Node, string>, refused: Set<string>) => (element: Element): void => {
  const attributes: Pair[] = [];
  for (const { name, value } of [...element.attributes])
    if (isKeepable(element.localName, name, value)) attributes.push([name, value]);
    else {
      refused.add(name);
      element.removeAttribute(name);
    }
  const stood = before.get(element);
  page.set(element, stood !== undefined ? { attributes, before: stood } : attributes.length === 0 ? PLAIN : { attributes });
};

const isAttributes = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const attributesIn = (drawing: readonly unknown[]): Record<string, unknown> | null => (isAttributes(drawing[1]) ? drawing[1] : null);
/** The first element of a tag inside a drawing. */
const within = (drawing: readonly unknown[], tag: string): readonly unknown[] | null => {
  for (const child of drawing.slice(1)) {
    if (!Array.isArray(child)) continue;
    const found = child[0] === tag ? (child as unknown[]) : within(child as unknown[], tag);
    if (found !== null) return found;
  }
  return null;
};

/** What of the page's attributes the drawing does not write itself: of words, those it does not have; else those of another name. */
const leftOf = (attributes: readonly Pair[], drawing: readonly unknown[] | null): readonly Pair[] => {
  const drawn = attributes.length === 0 || drawing === null ? null : attributesIn(drawing);
  if (drawn === null) return attributes;
  const left: Pair[] = [];
  for (const pair of attributes) {
    const [name, value] = pair;
    const ours = Object.hasOwn(drawn, name) ? (drawn[name] ?? null) : null;
    if (ours === null) left.push(pair);
    else if (WORDS.includes(name)) {
      const had = String(ours).toLowerCase().split(/\s+/);
      const words = value.split(/\s+/).filter((word) => word !== '' && !had.includes(word.toLowerCase()));
      if (words.length > 0) left.push([name, words.join(' ')]);
    }
  }
  return left;
};

/** An element that begins a block of its own where it is the first in a holder: the holder's first words are not loose. */
const BLOCK = /^(?:p|h[1-6]|ul|ol|dl|pre|hr|figure|table|blockquote|details|div|section|article|aside|header|footer|main|nav|address)$/;
/** Whether a holder's first words have no `<p>` around them; an item always begins with a paragraph, so there any other element says the same. */
const isBare = (holder: Element, item: boolean): boolean => {
  let node = holder.firstChild;
  while (node !== null && (node.nodeType === 8 || (node.nodeType === 3 && BLANK.test((node as Text).data)))) node = node.nextSibling;
  if (node === null || node.nodeType !== 1) return true;
  const { localName } = node as Element;
  return item ? localName !== 'p' : !BLOCK.test(localName);
};

export type Bagging = {
  page: Page;
  keeps: Keeps;
  /** A holder of blocks, and whether it is one that begins with a paragraph: null for one of text, and for a mark. */
  holds: 'blocks' | 'item' | null;
  /** A block, so what stood before it is its own: between two marks it is the text's. */
  block: boolean;
  /** What would be drawn for these attributes, or null where the plugin's drawing cannot say without its content. */
  drawing: (attrs: Attrs | null) => DOMOutputSpec | null;
};

/** The rule, handing over what is the page's own of an element of the page's. A rule that makes nothing itself has none to hand to. */
export const bagged = (rule: TagParseRule, { page, keeps, holds, block, drawing }: Bagging): TagParseRule => {
  if (rule.tag === undefined || rule.ignore === true || rule.skip !== undefined || rule.closeParent === true || rule.consuming === false || rule.node !== undefined || rule.mark !== undefined) return rule;
  const { getAttrs, attrs = null, ...rest } = rule;
  const bagOf = (dom: HTMLElement, given: Attrs | null): Own | null => {
    const found = page.get(dom);
    if (found === undefined) return null;
    const { localName } = dom;
    const parts: [tag: string, attributes: readonly Pair[]][] = [];
    for (const tag of keeps.inner ?? []) {
      const part = localName === tag ? dom : dom.querySelector(tag);
      const its = part === null ? undefined : page.get(part)?.attributes;
      if (its !== undefined && its.length > 0) parts.push([tag, its]);
    }
    /** A picture on its own is the figure's `img`: what is on it is the picture's. */
    const root = keeps.inner?.includes(localName) === true ? NONE : found.attributes;
    const bare = holds !== null && isBare(dom, holds === 'item');
    const tag = keeps.tags?.includes(localName) === true ? localName : undefined;
    const before = block ? found.before : undefined;
    let attributes = root;
    const inner: Record<string, readonly Pair[]> = {};
    /** Asked only where there is something it could write itself. */
    if (root.length > 0 || parts.length > 0) {
      const made = drawing(given);
      const drawn = Array.isArray(made) ? (made as unknown[]) : null;
      attributes = leftOf(root, drawn);
      for (const [name, its] of parts) {
        const left = leftOf(its, drawn === null ? null : within(drawn, name));
        if (left.length > 0) inner[name] = left;
      }
    }
    const hasInner = Object.keys(inner).length > 0;
    if (tag === undefined && before === undefined && attributes.length === 0 && !hasInner) return bare ? BARE : null;
    return { attributes, ...(tag === undefined ? null : { tag }), ...(bare ? { bare: true } : null), ...(before === undefined ? null : { before }), ...(hasInner ? { inner } : null) };
  };
  return {
    ...rest,
    getAttrs: (dom) => {
      const given = getAttrs === undefined ? attrs : getAttrs(dom);
      if (given === false) return false;
      const own = bagOf(dom, given);
      return own === null ? given : { ...given, own };
    },
  };
};

/**
 * What a style may show in the editor. A list of what is let through, since a property a browser adds could move a block out of the text or hide it. Not
 * `text-wrap`, which is part of `white-space` now: the engine needs the text laid out as typed.
 */
const SHOWN = /^(?:color|background-color|font-.+|text-(?!wrap).+|line-height|letter-spacing|word-spacing|vertical-align|list-style-type|border-.+|padding-.+)$/;
/** A value that takes an address, written out or by a function of its own. */
const LOADS = /(?:url|src|image|image-set|cross-fade|element|paint)\s*\(/i;

/** The declarations of a style that the editor shows, read by the engine's own parser on an element of a document that no window shows. */
export const styling = (): ((text: string, picture: boolean) => string) => {
  let spare: HTMLElement | null = null;
  return (text, picture) => {
    spare ??= document.implementation.createHTMLDocument('').createElement('i');
    const { style } = spare;
    style.cssText = text;
    let shown = '';
    for (let i = 0; i < style.length; i++) {
      const name = style[i];
      const value = style.getPropertyValue(name);
      if (value !== '' && !LOADS.test(value) && (SHOWN.test(name) || (picture && (name === 'width' || name === 'height')))) shown += `${name}: ${value};`;
    }
    return shown;
  };
};

/** A drawing with what the editor shows of the page's own. Everything else is in the value alone, so there is nothing of it to run or to be found by a script. */
export const dressed = (drawing: DOMOutputSpec, own: Own, { tags = [] }: Keeps, styleOf: (text: string, picture: boolean) => string): DOMOutputSpec => {
  if (!Array.isArray(drawing)) return drawing;
  const dress = (part: readonly unknown[], tag: string, attributes: readonly Pair[]): unknown[] => {
    const given = attributesIn(part);
    const all: Record<string, unknown> = { ...given };
    for (const [name, value] of attributes) {
      const had = all[name] ?? null;
      if (name === 'style') {
        const style = had === null ? styleOf(value, tag === 'img') : '';
        if (style !== '') all[name] = style;
      } else if (!isShown(tag, name)) continue;
      else if (had === null) all[name] = value;
      else if (WORDS.includes(name)) all[name] = joined(String(had), value);
    }
    return [tag, all, ...part.slice(given === null ? 1 : 2)];
  };
  const { inner = {} } = own;
  const inside = (part: readonly unknown[]): unknown[] =>
    part.map((child) => {
      if (!Array.isArray(child)) return child as unknown;
      const [tag] = child as [string];
      const deeper = inside(child as unknown[]);
      return Object.hasOwn(inner, tag) ? dress(deeper, tag, inner[tag]) : deeper;
    });
  const whole = drawing as unknown as readonly unknown[];
  return dress(own.inner === undefined ? whole : inside(whole), own.tag !== undefined && tags.includes(own.tag) ? own.tag : (whole[0] as string), own.attributes) as unknown as DOMOutputSpec;
};

const hasBag = ({ attrs }: ProseNode | Mark): boolean => (attrs.own ?? null) !== null;

/** The slice with every bag in it emptied; the same one where there is none. */
export const bagless = (slice: Slice): Slice => {
  const plain = (content: Fragment): Fragment => {
    let changed = false;
    const children: ProseNode[] = [];
    content.forEach((child) => {
      const inside = child.isText ? child.content : plain(child.content);
      const marks = child.marks.some(hasBag) ? child.marks.reduce((set: readonly Mark[], mark) => (hasBag(mark) ? mark.type.create({ ...mark.attrs, own: null }) : mark).addToSet(set), []) : child.marks;
      const same = inside === child.content && marks === child.marks && !hasBag(child);
      if (!same) changed = true;
      children.push(same ? child : child.isText ? child.mark(marks) : child.type.create(hasBag(child) ? { ...child.attrs, own: null } : child.attrs, inside, marks));
    });
    return changed ? Fragment.from(children) : content;
  };
  const content = plain(slice.content);
  return content === slice.content ? slice : new Slice(content, slice.openStart, slice.openEnd);
};
