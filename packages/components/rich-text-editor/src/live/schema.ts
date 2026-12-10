/**
 * **The schema, made of the plugins**: ours go in by the same door as a page's, so the core names only `doc`, `paragraph` and `text`. The order of
 * `plugins` is the order in the schema: the first block of a group is its default, the first mark is the outermost.
 *
 * What a node or a mark draws is walked by the markup check at each draw, so no value from a document, a paste or a collaborator makes a declared
 * plugin draw what can run or load: a refused drawing is drawn as a plain box around its content, and development names the plugin.
 */
import { Schema } from 'prosemirror-model';
import type { AttributeSpec, MarkSpec, Node as ProseNode, NodeSpec, Mark, DOMOutputSpec } from 'prosemirror-model';
import { misuse, warnOnce } from '@verajs/shared-utils';
import type { RichTextPlugin } from '../element.js';
import { PROSE } from '../diagnostics.js';
import { markupCheck } from './markup-check.js';
import type { MarkupCheck } from './markup-check.js';

/** The three the core cannot be without. `paragraph` is first of `block`, so it is the default block whatever a plugin adds. */
const CORE: Record<string, NodeSpec> = {
  doc: { content: 'block+' },
  paragraph: { content: 'inline*', group: 'block', parseDOM: [{ tag: 'p' }], toDOM: () => ['p', 0] },
};
const TEXT: NodeSpec = { group: 'inline' };

const isPlain = (value: unknown): boolean => value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

/** An attribute with no `validate` takes text, numbers, booleans and null alone: an array from a document's JSON would be drawn as an element. */
const plainOnly = (name: string): ((value: unknown) => void) => (value) => {
  if (!isPlain(value)) throw new RangeError(misuse(name, 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value'](`the attribute ${name} takes text, a number, a boolean or null`)));
};
const guarded = (attrs: Readonly<Record<string, AttributeSpec>> | undefined): Record<string, AttributeSpec> | undefined => {
  if (attrs === undefined) return undefined;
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

const checkedNode = (check: MarkupCheck, owner: string, name: string, spec: NodeSpec): NodeSpec => {
  const draw = spec.toDOM;
  if (draw === undefined) return { ...spec, attrs: guarded(spec.attrs) };
  return {
    ...spec,
    attrs: guarded(spec.attrs),
    toDOM: (node: ProseNode): DOMOutputSpec => {
      const answer = draw(node);
      const why = check.refused(answer, passedBy(spec.attrs, node.attrs));
      if (why === null) return answer;
      refusedDrawing(owner, name, why);
      return node.isLeaf ? (node.isInline ? ['span'] : ['div']) : [node.isInline ? 'span' : 'div', 0];
    },
  };
};
const checkedMark = (check: MarkupCheck, owner: string, name: string, spec: MarkSpec): MarkSpec => {
  const draw = spec.toDOM;
  if (draw === undefined) return { ...spec, attrs: guarded(spec.attrs) };
  return {
    ...spec,
    attrs: guarded(spec.attrs),
    toDOM: (mark: Mark, inline: boolean): DOMOutputSpec => {
      const answer = draw(mark, inline);
      const why = check.refused(answer, passedBy(spec.attrs, mark.attrs));
      if (why === null) return answer;
      refusedDrawing(owner, name, why);
      return ['span', 0];
    },
  };
};

export type Made = { schema: Schema; check: MarkupCheck; harmless: ReadonlySet<string> };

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
  for (const [name, spec] of Object.entries(CORE)) nodes[name] = checkedNode(check, 'the core', name, spec);
  const marks: Record<string, MarkSpec> = {};
  const harmless = new Set<string>();
  for (const plugin of plugins) {
    for (const [name, spec] of Object.entries(plugin.nodes ?? {})) {
      claim('node', name, plugin.name, plugin.replaces);
      nodes[name] = checkedNode(check, plugin.name, name, spec);
    }
    for (const [name, spec] of Object.entries(plugin.marks ?? {})) {
      claim('mark', name, plugin.name, plugin.replaces);
      marks[name] = checkedMark(check, plugin.name, name, spec);
    }
    for (const name of Object.keys(plugin.commands ?? {})) claim('command', name, plugin.name, plugin.replaces);
    for (const tag of plugin.harmless ?? []) harmless.add(tag);
  }
  nodes.text = TEXT;
  return { schema: new Schema({ nodes, marks }), check, harmless };
};

/** The tag each parse rule of the schema reads, for the loss check: `h2`, `a`, `price-card`. */
export const tagsOf = (schema: Schema): Set<string> => {
  const tags = new Set<string>();
  const add = (rules: readonly { tag?: string }[] | undefined): void => {
    for (const { tag } of rules ?? []) for (const each of tag?.split(',') ?? []) {
      const found = /^\s*([a-z][a-z0-9-]*)/i.exec(each);
      if (found !== null) tags.add(found[1].toLowerCase());
    }
  };
  for (const type of Object.values(schema.nodes)) add(type.spec.parseDOM);
  for (const type of Object.values(schema.marks)) add(type.spec.parseDOM);
  return tags;
};
