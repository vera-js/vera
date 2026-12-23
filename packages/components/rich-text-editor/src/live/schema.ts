/**
 * **The schema, made of the plugins**: ours go in by the same door as a page's, so the core names only `doc`, `paragraph` and `text`. The order of
 * `plugins` is the order in the schema: the first block of a group is its default, the first mark is the outermost.
 *
 * What a node or a mark draws is walked by the markup check at each draw, so no value from a document, a paste or a collaborator makes a declared
 * plugin draw what can run or load: a refused drawing is drawn as a plain box around its content, and development names the plugin.
 */
import { DOMParser as ProseParser, Schema } from 'prosemirror-model';
import type { AttributeSpec, Attrs, DOMSerializer, MarkSpec, Node as ProseNode, NodeSpec, NodeType, ParseRule, TagParseRule, Mark, DOMOutputSpec } from 'prosemirror-model';
import { misuse, warnOnce } from '@verajs/shared-utils';
import type { RichTextPlugin } from '../element.js';
import { PROSE } from '../diagnostics.js';
import { markupCheck } from './markup-check.js';
import type { MarkupCheck } from './markup-check.js';
import { bagged, dressed, styling } from './bag.js';
import type { Bagging, Reading, Tags } from './bag.js';
import { isBetween, isOwn, keepsOf, ownOf } from './own.js';
import type { Keeps } from './own.js';

/** The three the core cannot be without. `paragraph` is first of `block`, so it is the default block whatever a plugin adds. */
const CORE: Record<string, NodeSpec> = {
  /**
   * `after` is what stands after the last block of the page's text: there is no block after it to have it as its own. `bare` is a text that is one run of words with
   * no tag around it, as a field of one line holds.
   */
  doc: { content: 'block+', attrs: { bare: { default: false, validate: 'boolean' }, after: { default: '', validate: (value: unknown) => {
    if (typeof value !== 'string' || !isBetween(value)) throw new RangeError(misuse('after', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value']('what stands after the last block is comments and the space between them')));
  } } } },
  paragraph: { content: 'inline*', group: 'block', parseDOM: [{ tag: 'p' }], toDOM: () => ['p', 0] },
};
const TEXT: NodeSpec = { group: 'inline' };

const isPlain = (value: unknown): boolean => value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

/** Once a value, as `isOwn` below, so both stay calls. An attribute with no `validate` takes text, numbers, booleans and null alone: an array from a document's JSON would be drawn as an element. */
const plainOnly = (name: string): ((value: unknown) => void) => (value) => {
  if (/*@__NOINLINE__*/ isPlain(value) === false) throw new RangeError(misuse(name, 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value'](`the attribute ${name} takes text, a number, a boolean or null`)));
};
const guarded = (attrs: Readonly<Record<string, AttributeSpec>> = {}): Record<string, AttributeSpec> => {
  const out: Record<string, AttributeSpec> = {};
  for (const [name, spec] of Object.entries(attrs)) out[name] = spec.validate === undefined ? { ...spec, validate: plainOnly(name) } : spec;
  return out;
};

/** A value one of the node's own `validate` functions let through: the door for a custom property in `style`. */
const passedBy = (attrs: Readonly<Record<string, AttributeSpec>> | undefined, values: Readonly<Record<string, unknown>>) => (value: string): boolean => {
  if (attrs === undefined) return false;
  for (const [name, spec] of Object.entries(attrs)) if (typeof spec.validate === 'function' && String(values[name]) === value) return true;
  return false;
};

/** Said once a plugin and a name. */
const refusedDrawing = (owner: string, name: string, why: string): void => {
  if (__DEV__) warnOnce('rich-text-editor', '<vera-rich-text-editor>', 'rich-text-editor-refused-drawing', __DEV__ && PROSE['rich-text-editor-refused-drawing'](owner, name, why), `${owner} ${name}`);
};

/** What the two below need of the schema they make. */
type Making = { check: MarkupCheck; styleOf: ReturnType<typeof styling>; drawings: Drawings; pages: Pages; schema: () => Schema };
/** What the page's own text is read by: each node's and mark's rules as they were given, and what it takes to have them hand over a bag. */
type Pages = Record<'nodes' | 'marks', Record<string, { rules: readonly ParseRule[]; bagging: Omit<Bagging, 'reading'> }>>;
/** What each node and mark draws of itself, checked: the writer's, which puts all that is the page's own on it, where `toDOM` puts what the editor shows. */
type Drawings = Pick<DOMSerializer, 'nodes' | 'marks'>;

/** What the spec keeps, less a tag that no drawing may have. The spec in the schema has this one, so the writer reads the same list. */
const kept = (check: MarkupCheck, spec: NodeSpec | MarkSpec): Keeps => {
  const { tags = [], ...rest } = keepsOf(spec);
  return { ...rest, tags: tags.filter((tag) => check.refused([tag]) === null) };
};

/** `own`, on every node and mark that is drawn, beside the plugin's attributes: what the page's text has on its element and no plugin named. */
const withOwn = (owner: string, name: string, attrs: Readonly<Record<string, AttributeSpec>> | undefined, { tags = [], inner = [] }: Keeps): Record<string, AttributeSpec> => {
  if (attrs !== undefined && Object.hasOwn(attrs, 'own')) throw new Error(misuse('plugins', 'rich-text-editor-name-taken', __DEV__ && PROSE['rich-text-editor-name-taken'](`attribute of ${name}`, 'own', 'the core', owner)));
  /** The engine asks at each node it makes, three times for one it reads: a bag never changes, so each is looked through once. */
  const passed = new WeakSet<object>();
  return {
    ...guarded(attrs),
    own: { default: null, validate: (value: unknown) => {
      if (value === null || passed.has(value as object)) return;
      if (/*@__NOINLINE__*/ isOwn(value, tags, inner) === false) throw new RangeError(misuse('own', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value'](`what ${name} keeps of the page's element holds what no page's text can`)));
      passed.add(value as object);
    } },
  };
};

const checkedNode = ({ check, styleOf, drawings, pages, schema }: Making, owner: string, name: string, spec: NodeSpec): NodeSpec => {
  const draw = spec.toDOM;
  if (draw === undefined) return { ...spec, attrs: guarded(spec.attrs) };
  const keeps = kept(check, spec);
  const plain = (node: ProseNode): DOMOutputSpec => {
    const answer = draw(node);
    const why = check.refused(answer, passedBy(spec.attrs, node.attrs));
    if (why === null) return answer;
    refusedDrawing(owner, name, why);
    return node.isLeaf ? (node.isInline ? ['span'] : ['div']) : [node.isInline ? 'span' : 'div', 0];
  };
  drawings.nodes[name] = plain;
  const { content = '' } = spec;
  pages.nodes[name] = {
    rules: spec.parseDOM ?? [],
    bagging: {
      keeps,
      holds: /^\(?\s*paragraph\b/.test(content) ? 'item' : /^\(?\s*block\b/.test(content) ? 'blocks' : null,
      mark: false,
      drawing: blank((attrs) => plain(schema().nodes[name].create(attrs))),
    },
  };
  return {
    ...spec,
    keeps,
    attrs: withOwn(owner, name, spec.attrs, keeps),
    parseDOM: keeps.pageOnly === true ? undefined : spec.parseDOM,
    toDOM: (node: ProseNode): DOMOutputSpec => {
      const own = ownOf(node.attrs);
      return own === null ? plain(node) : dressed(plain(node), own, keeps, styleOf);
    },
  };
};
const checkedMark = ({ check, styleOf, drawings, pages, schema }: Making, owner: string, name: string, spec: MarkSpec): MarkSpec => {
  const draw = spec.toDOM;
  if (draw === undefined) return { ...spec, attrs: guarded(spec.attrs) };
  const keeps = kept(check, spec);
  const plain = (mark: Mark, inline: boolean): DOMOutputSpec => {
    const answer = draw(mark, inline);
    const why = check.refused(answer, passedBy(spec.attrs, mark.attrs));
    if (why === null) return answer;
    refusedDrawing(owner, name, why);
    return ['span', 0];
  };
  drawings.marks[name] = plain;
  pages.marks[name] = { rules: spec.parseDOM ?? [], bagging: { keeps, holds: null, mark: true, drawing: blank((attrs) => plain(schema().marks[name].create(attrs), true)) } };
  return {
    ...spec,
    keeps,
    attrs: withOwn(owner, name, spec.attrs, keeps),
    parseDOM: keeps.pageOnly === true ? undefined : spec.parseDOM,
    toDOM: (mark: Mark, inline: boolean): DOMOutputSpec => {
      const own = ownOf(mark.attrs);
      return own === null ? plain(mark, inline) : dressed(plain(mark, inline), own, keeps, styleOf);
    },
  };
};
/** A plugin's drawing of an element with nothing in it yet, asked for the names it writes: null from one that looks in its content. */
const blank = (draw: (attrs: Attrs | null) => DOMOutputSpec) => (attrs: Attrs | null): DOMOutputSpec | null => {
  try {
    return draw(attrs);
  } catch {
    return null;
  }
};

/** The engine's own, which its types leave out: the rules of these specs in the order it asks them. */
const { schemaRules } = ProseParser as unknown as { schemaRules: (of: Record<'nodes' | 'marks', object>) => ParseRule[] };

export type Made = {
  schema: Schema;
  check: MarkupCheck;
  harmless: ReadonlySet<string>;
  drawings: Drawings;
  tags: Tags;
  /** What a plugin's rule says is nothing, as one selector; empty where there is none. */
  ignored: string;
  /** The parser of the page's own text, for one way of reading it. */
  parserOf: (reading: Reading) => ProseParser;
};

/** Throws where two plugins name one node, mark or command, or a plugin allows an element that can never be. */
export const schemaOf = (plugins: readonly RichTextPlugin[]): Made => {
  const check = markupCheck(plugins.flatMap((plugin) => plugin.elements ?? []));
  const owners = new Map<string, string>([['doc', 'the core'], ['paragraph', 'the core'], ['text', 'the core']]);
  const claim = (kind: string, name: string, owner: string, replaces = false): void => {
    const key = `${kind} ${name}`;
    const had = owners.get(kind === 'node' ? name : key);
    /** The core's three are never replaced: the schema is built on them. */
    if (had !== undefined && !(replaces && had !== 'the core')) throw new Error(misuse('plugins', 'rich-text-editor-name-taken', __DEV__ && PROSE['rich-text-editor-name-taken'](kind, name, had, owner)));
    owners.set(kind === 'node' ? name : key, owner);
  };
  const nodes: Record<string, NodeSpec> = {};
  const pages: Pages = { nodes: {}, marks: {} };
  const making: Making = { check, styleOf: styling(), drawings: { nodes: {}, marks: {} }, pages, schema: () => schema };
  for (const [name, spec] of Object.entries(CORE)) nodes[name] = checkedNode(making, 'the core', name, spec);
  const marks: Record<string, MarkSpec> = {};
  const harmless = new Set<string>();
  for (const plugin of plugins) {
    for (const [name, spec] of Object.entries(plugin.nodes ?? {})) {
      claim('node', name, plugin.name, plugin.replaces);
      nodes[name] = checkedNode(making, plugin.name, name, spec);
    }
    for (const [name, spec] of Object.entries(plugin.marks ?? {})) {
      claim('mark', name, plugin.name, plugin.replaces);
      marks[name] = checkedMark(making, plugin.name, name, spec);
    }
    for (const name of Object.keys(plugin.commands ?? {})) claim('command', name, plugin.name, plugin.replaces);
    for (const tag of plugin.harmless ?? []) harmless.add(tag);
  }
  nodes.text = TEXT;
  const schema: Schema = new Schema({ nodes, marks });
  const nodesOf = (has: (type: NodeType) => boolean): (readonly ParseRule[])[] => Object.keys(pages.nodes).filter((name) => has(schema.nodes[name])).map((name) => pages.nodes[name].rules);
  const atoms = tagsIn(nodesOf((type) => type.isInline));
  return {
    schema,
    check,
    harmless,
    drawings: making.drawings,
    tags: {
      atoms,
      inline: new Set([...atoms, ...tagsIn(Object.values(pages.marks).map(({ rules }) => rules))]),
      blocks: tagsIn(nodesOf((type) => !type.isInline)),
      texts: tagsIn(nodesOf((type) => type.isTextblock)),
    },
    ignored: Object.values(pages.nodes).flatMap(({ rules }) => rules.flatMap(({ tag, ignore }) => (ignore === true && tag !== undefined ? tag : []))).join(', '),
    parserOf: (reading) => {
      /** A rule on a style is a paste's: the page's style comes back as it is, on its element. */
      const specs = (kind: 'nodes' | 'marks') =>
        Object.fromEntries(Object.entries(pages[kind]).map(([name, { rules, bagging }]) => [name, { spec: { parseDOM: rules.filter(({ tag }) => tag !== undefined).map((rule) => bagged(rule as TagParseRule, { ...bagging, reading })) } }]));
      /** The engine's own order of rules. */
      return new ProseParser(schema, schemaRules({ nodes: specs('nodes'), marks: specs('marks') }));
    },
  };
};

/** The tag each parse rule of these reads: `h2`, `a`, `price-card`. */
const tagsIn = (all: readonly (readonly ParseRule[])[]): Set<string> => {
  const tags = new Set<string>();
  for (const { tag } of all.flat()) for (const each of tag?.split(',') ?? []) {
    const found = /^\s*([a-z][a-z0-9-]*)/i.exec(each);
    if (found !== null) tags.add(found[1].toLowerCase());
  }
  return tags;
};
