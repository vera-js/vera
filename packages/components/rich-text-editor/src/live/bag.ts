/**
 * **What is the page's own, on its way in and to the screen.** An element of the page's text that becomes a node or a mark hands it what the schema does not name
 * (`own`, one attribute beside the plugin's), and the editor shows the few of those that change how a text looks.
 *
 * **Only the page's text fills one.** The rules here are the reader's alone (`reader.ts`): a paste, and what the browser made where a person typed, are read by the
 * schema's own, which know no bag. A paste has one more way in, the nodes' attributes that ProseMirror reads from the paste's own `data-pm-slice`: so every bag in
 * a pasted slice is emptied (`bagless`), whatever put it there.
 */
import { Fragment, Slice } from 'prosemirror-model';
import type { Attrs, DOMOutputSpec, Mark, Node as ProseNode, TagParseRule } from 'prosemirror-model';
import { WORDS, isBetween, isShown, joined, keepsOf, ownOf } from './own.js';
import type { Keeps, Own, Pair } from './own.js';

const BLANK = /^[\t\n\f\r ]*$/;
const NONE: readonly Pair[] = [];
const pairsOf = (element: Element): readonly Pair[] => [...element.attributes].map(({ name, value }) => [name, value] as const);

/** The page's characters for a comment or for white space alone, which may stand between two blocks; null for any other node. */
export const betweenOf = (node: Node): string | null => {
  const { data = '' } = node as Partial<CharacterData>;
  const text = node.nodeType === 8 ? (/^\?[^>]*$/.test(data) ? `<${data}>` : `<!--${data}-->`) : node.nodeType === 3 ? data : null;
  return text !== null && (node.nodeType === 8 ? isBetween(text) : BLANK.test(text)) ? text : null;
};
/** All of it that stands right before `node`, or, given a holder's last child, at its end. */
const stoodTo = (last: Node | null): string => {
  let run = '';
  for (let node = last, text; node !== null && (text = betweenOf(node)) !== null; node = node.previousSibling) run = text + run;
  return run;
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

/** What the schema reads, by tag. */
export type Tags = { readonly inline: ReadonlySet<string>; readonly blocks: ReadonlySet<string>; readonly texts: ReadonlySet<string>; readonly atoms: ReadonlySet<string> };

/** The tag of the block a holder begins with, or null where it begins with words, or with nothing. */
const firstBlockOf = (holder: Element, { inline }: Tags): string | null => {
  let node = holder.firstChild;
  while (node !== null && betweenOf(node) !== null) node = node.nextSibling;
  return node !== null && node.nodeType === 1 && !inline.has((node as Element).localName) ? (node as Element).localName : null;
};

/** One reading of the page's text, with what the rules note as they go. */
export type Reading = {
  tags: () => Tags;
  /** Tags that became another by a plugin's drawing: `mark>strong`. What its drawing writes is its own. */
  drawn: Set<string>;
  /**
   * Where a first reading would not write a text back as it was: the blocks in a holder, read each by itself; and each mark has a number of its own, in the page's
   * order, so two alike side by side stay two.
   */
  careful?: { inside: (holder: Element, kind: 'blocks' | 'item') => Fragment; count: () => number };
};
export type Bagging = {
  reading: Reading;
  keeps: Keeps;
  /** A holder of blocks, and whether it is one that begins with a paragraph: null for one of text, and for a mark. */
  holds: 'blocks' | 'item' | null;
  /** A mark, whose order among those around it is noted; what stands between two blocks is no mark's. */
  mark: boolean;
  /** What would be drawn for these attributes, or null where the plugin's drawing cannot say without its content. */
  drawing: (attrs: Attrs | null) => DOMOutputSpec | null;
};

/** The rule, handing over what is the page's own of an element of the page's. A rule that makes nothing itself has none to hand to, and HTML that is held has it all. */
export const bagged = (rule: TagParseRule, { reading, keeps, holds, mark, drawing }: Bagging): TagParseRule => {
  const { getAttrs, attrs = null, ...rest } = rule;
  if (keeps.source === true || rule.ignore === true || rule.skip !== undefined || rule.closeParent === true || rule.consuming === false || rule.node !== undefined || rule.mark !== undefined) return rule;
  const { tags = [], inner = [] } = keeps;
  const { careful } = reading;
  /** Tags its drawing writes as they are: asked for once. */
  const same = new Set<string>();
  const bagOf = (dom: HTMLElement, given: Attrs | null): Own | null => {
    const { localName } = dom;
    const isInner = inner.includes(localName);
    /** A picture on its own is the figure's `img`: what is on it is the picture's. */
    const root = isInner ? NONE : pairsOf(dom);
    const parts: [tag: string, attributes: readonly Pair[]][] = [];
    const lacks: string[] = [];
    for (const tag of inner) {
      const part = localName === tag ? dom : dom.querySelector(tag);
      if (part === null) lacks.push(tag);
      else if (part.attributes.length > 0) parts.push([tag, pairsOf(part)]);
    }
    let attributes = root;
    const inside: Record<string, readonly Pair[]> = {};
    /** Asked only where there is something it could write itself, or its tag is not known to be the page's. */
    if (root.length > 0 || parts.length > 0 || !same.has(localName)) {
      const made = drawing(given);
      const drawn = Array.isArray(made) ? (made as unknown[]) : null;
      attributes = leftOf(root, drawn);
      for (const [name, its] of parts) {
        const left = leftOf(its, drawn === null ? null : within(drawn, name));
        if (left.length > 0) inside[name] = left;
      }
      const tag = drawn?.[0];
      if (isInner) lacks.push(String(tag));
      else if (tag === localName || tags.includes(localName)) same.add(localName);
      else reading.drawn.add(`${localName}>${String(tag)}`);
    }
    const own: { -readonly [name in keyof Own]: Own[name] } = { attributes };
    if (Object.keys(inside).length > 0) own.inner = inside;
    if (tags.includes(localName)) own.tag = localName;
    if (lacks.length > 0) own.lacks = lacks;
    if (holds !== null) {
      /** An item always begins with a paragraph, so one that begins with another block has an empty one, which is not the page's. */
      const first = /*@__NOINLINE__*/ firstBlockOf(dom, reading.tags());
      if (first === null || (holds === 'item' && first !== 'p')) own.bare = true;
    }
    if (mark) {
      let depth = 0;
      for (let around = dom.parentElement; around !== null && reading.tags().inline.has(around.localName); around = around.parentElement) depth++;
      const nth = careful?.count() ?? depth;
      if (nth > 0) own.nth = nth;
    } else {
      const before = stoodTo(dom.previousSibling);
      if (before !== '') own.before = before;
      /** Of one that holds words it is the text's. */
      const after = reading.tags().texts.has(localName) ? '' : stoodTo(dom.lastChild);
      if (after !== '') own.after = after;
    }
    return attributes.length === 0 && Object.keys(own).length === 1 ? null : own;
  };
  return {
    ...rest,
    ...(careful !== undefined && holds !== null && rule.contentElement === undefined && rule.getContent === undefined ? { getContent: (dom: Node) => careful.inside(dom as Element, holds) } : null),
    getAttrs: (dom) => {
      const given = getAttrs === undefined ? attrs : getAttrs(dom);
      if (given === false) return false;
      /** Once an element of the page's text: a call, and not a function made anew for each. */
      const own = /*@__NOINLINE__*/ bagOf(dom, given);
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

/** What is the page's own of a block that becomes one of another kind: less its tag, and what the page had of the elements its drawing had inside. */
export const kindless = ({ attrs }: ProseNode): Own | null => {
  const own = ownOf(attrs);
  if (own === null) return null;
  const { tag: _tag, inner: _inner, lacks: _lacks, ...rest } = own;
  return rest.attributes.length === 0 && Object.keys(rest).length === 1 ? null : rest;
};

const hasBag = ({ attrs }: ProseNode | Mark): boolean => ownOf(attrs) !== null;

/** The slice with every bag in it emptied, and of what is held as the page's HTML its words; the same one where there is neither. */
export const bagless = (slice: Slice): Slice => {
  const plain = (content: Fragment): Fragment => {
    let changed = false;
    const children: ProseNode[] = [];
    content.forEach((child) => {
      const marks = child.marks.some(hasBag) ? child.marks.reduce((set: readonly Mark[], mark) => (hasBag(mark) ? mark.type.create({ ...mark.attrs, own: null }) : mark).addToSet(set), []) : child.marks;
      if (keepsOf(child.type.spec).source === true) {
        changed = true;
        const { schema } = child.type;
        const words = child.attrs.words as string;
        const text = words === '' ? null : schema.text(words, marks);
        if (!child.isInline) children.push(schema.nodes.paragraph.create(null, text));
        else if (text !== null) children.push(text);
        return;
      }
      const inside = child.isText ? child.content : plain(child.content);
      const same = inside === child.content && marks === child.marks && !hasBag(child);
      if (!same) changed = true;
      children.push(same ? child : child.isText ? child.mark(marks) : child.type.create(hasBag(child) ? { ...child.attrs, own: null } : child.attrs, inside, marks));
    });
    return changed ? Fragment.from(children) : content;
  };
  const content = plain(slice.content);
  return content === slice.content ? slice : new Slice(content, slice.openStart, slice.openEnd);
};
