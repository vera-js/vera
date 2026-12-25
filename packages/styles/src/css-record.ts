/**
 * **What both `data-vd-css` entries share**: the per-tree record, the hash path and the frame-delayed removal. The full
 * directive (`@verajs/styles/css`) adds the scoping pipeline in front; the served one (`@verajs/styles/css-served`) is
 * this alone, for pages whose rules arrive with the markup.
 *
 * **One record per tree, shared by every copy of either entry** (a page can load a bundle and a CDN script, or both
 * entries): kept on the document or shadow root under a `_$…$` key the minifier leaves alone, versioned, fields only
 * ever added, so every copy counts the same users and delivers each rule once. Nothing is kept at module level.
 */

type Tree = Document | ShadowRoot;
/**
 * One hash's rules in one tree: their source (a collision check; empty when the server wrote them, until a client text
 * reaches them), how many elements use them, and where they landed.
 */
type Entry = { text: string; css: string; users: number; sheet: CSSStyleSheet | null; node: Element | null };
/** One text's pipeline result, and the query tokens it was read with. */
type Scoped = { hash: string; css: string; refused: string[] };
/**
 * The tree's record. `v` grows when a field is added; a copy reads only the fields of its own version or lower. `texts`
 * remembers each delivered text's result, so the pipeline runs once per text, not once per element (200 elements of
 * 20 texts: 200 runs took 5.5 ms cold); an entry leaves with its hash's rules.
 */
type Record_ = { v: 1; hashes: Map<string, Entry>; texts: Map<string, readonly [tokens: unknown, out: Scoped]> };

const KEY = '_$veraCss$';
/** A value that is exactly a hash: written by the directive or a server, never CSS. */
export const HASH = /^[0-9a-f]{16}$/;
/** The attribute on a `<style>` holding one hash's rules. Outside the directives' `data-vd-` prefix, which the engine reads. */
export const RULES = 'data-vera-css';

export const recordOf = (tree: Tree): Record_ =>
  ((tree as unknown as Record<string, Record_>)[KEY] ??= { v: 1, hashes: new Map(), texts: new Map() });

/**
 * The tree an element renders in: a shadow root by its node type and `host` (never `instanceof`, which another window's
 * root fails), else its document.
 */
export const treeOf = (el: Element): Tree => {
  const node = el.getRootNode();
  return node.nodeType === 11 && 'host' in node ? (node as ShadowRoot) : el.ownerDocument;
};

/** A `<style>` holding one hash's rules, appended to the tree (the head, or the shadow root). */
export const styleFor = (tree: Tree, doc: Document, css: string, hash: string) => {
  const style = doc.createElement('style');
  style.setAttribute(RULES, hash);
  style.textContent = css;
  (tree.nodeType === 9 ? doc.head : tree).appendChild(style);
  return style;
};

/** Puts one hash's rules into a tree: an adopted sheet where the tree has them, else a `<style>` (jsdom). */
export const deliver = (tree: Tree, entry: Entry, hash: string) => {
  const doc = tree.nodeType === 9 ? (tree as Document) : (tree as ShadowRoot).ownerDocument;
  const view = doc.defaultView;
  if (tree.adoptedStyleSheets && view) {
    const sheet = new view.CSSStyleSheet();
    sheet.replaceSync(entry.css);
    tree.adoptedStyleSheets = [...tree.adoptedStyleSheets, sheet];
    entry.sheet = sheet;
  } else entry.node = styleFor(tree, doc, entry.css, hash);
};

/** Takes one hash's rules out of a tree, if it still has no user when the delayed removal runs. */
const retire = (tree: Tree, hash: string) => {
  const record = recordOf(tree);
  const entry = record.hashes.get(hash);
  if (entry === undefined || entry.users > 0) return;
  record.hashes.delete(hash);
  record.texts.delete(entry.text);
  if (entry.sheet !== null) tree.adoptedStyleSheets = tree.adoptedStyleSheets.filter((sheet) => sheet !== entry.sheet);
  entry.node?.remove();
};

/**
 * The entry for a hash, if this tree holds its rules: delivered here, or written by the server (its `<style>` arrives
 * with the page, and is taken into the record here so the last user's leaving removes it), or carried by the element
 * itself from the tree it was styled in (moved into a shadow root, or adopted from another document: its rules are
 * delivered here too). Any other hash styles nothing: undefined.
 */
export const held = (tree: Tree, hash: string, el: Element): Entry | undefined => {
  const hashes = recordOf(tree).hashes;
  let entry = hashes.get(hash);
  if (entry === undefined) {
    const node = tree.querySelector(`style[${RULES}="${hash}"]`);
    const carried = (el as unknown as Record<string, readonly [string, string] | undefined>)[KEY];
    if (node !== null) hashes.set(hash, (entry = { text: '', css: node.textContent ?? '', users: 0, sheet: null, node }));
    else if (carried?.[0] === hash) {
      hashes.set(hash, (entry = { text: '', css: carried[1], users: 0, sheet: null, node: null }));
      deliver(tree, entry, hash);
    } else return undefined;
  }
  return entry;
};

/**
 * Counts the element as a user of the hash's rules, writes the hash into its attribute, and returns what uncounts it.
 * The rules go a frame after the last user leaves, not at once: an element that leaves and returns within the frame (a
 * keyed list's move, the directive restarting on the hash it just wrote, a move split across tasks) keeps them, where
 * removing at once would drop the rules and insert them again, a style recalculation each. Pinned by the node row "a
 * move split across tasks within one frame". Where there is no frame (a server), they go at once.
 */
export const count = (el: Element, tree: Tree, hash: string, entry: Entry) => {
  entry.users++;
  /** The rules travel with the element, so a move into another tree can deliver them there (`held`). */
  (el as unknown as Record<string, readonly [string, string]>)[KEY] = [hash, entry.css];
  if (el.getAttribute('data-vd-css') !== hash) el.setAttribute('data-vd-css', hash);
  return () => {
    entry.users--;
    if (entry.users > 0) return;
    const raf = el.ownerDocument.defaultView?.requestAnimationFrame;
    if (raf === undefined) retire(tree, hash);
    else raf(() => retire(tree, hash));
  };
};

/** What `@verajs/directives/core` keeps of a start, whose directives have an `init`: the undoing by its own name. The full engine takes the function `apply` answers. */
export const instance = (undo: (() => void) | undefined): { destroy: () => void } | undefined => undo && { destroy: undo };
