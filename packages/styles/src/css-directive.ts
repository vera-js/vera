/**
 * **`data-vd-css`: scoped CSS carried in markup** (`@verajs/styles/css`). The author writes CSS for one element in its
 * markup, `:scope` meaning the element; the directive runs the shared pipeline (`scopeCss`: sanitize, hash, namespace,
 * wrap), writes the text's hash back into the attribute so `@scope ([data-vd-css="<hash>"])` matches the element and
 * its subtree, and delivers the rules once per hash into the tree the element renders in. The grammar and the output are
 * shared with another engine and pinned by `docs/scoped-css-spec/`. The record, the hash path and the removal are
 * `css-record.ts`, shared with the served entry (`@verajs/styles/css-served`).
 *
 * Wired in `@verajs/directives` it is asked by `apply`, in `@verajs/directives/core` by `init`: with no engine layer, so beside motion.
 *
 *   wireDirectives([scopedCss]);
 *   <article data-vd-css=":scope { padding: 1rem } h2 { margin: 0 }">…</article>
 */
import { diagnostic, scopeCss, warnOnce } from '@verajs/shared-utils';
import { count, deliver, HASH, held, instance, recordOf, RULES, styleFor, treeOf } from './css-record.js';
import { PROSE } from './diagnostics.js';

/** Whether this engine can scope: without `@scope`, a block would style the whole page, so none is delivered. */
const scoping = (doc: Document) => {
  const view = doc.defaultView as (Window & { CSSScopeRule?: unknown }) | null;
  return view === null || typeof view.CSSScopeRule === 'function';
};

/**
 * Registers the element's text in its tree (or, for a hash, the rules the tree already holds), and returns what undoes
 * it. The hash it writes back is its own write, which the directives engine keeps the instance through. A rebuild
 * from the hash (the kernel, or an author writing it) finds the entry and counts the element again, and the first
 * setup's teardown uncounts it, so the rules stay.
 */
const use = (el: Element, value: string, tokens: Readonly<Record<string, string>> | undefined) => {
  const tree = treeOf(el);
  if (HASH.test(value)) {
    const entry = held(tree, value, el);
    return entry === undefined ? undefined : count(el, tree, value, entry);
  }
  if (!scoping(el.ownerDocument)) {
    if (__DEV__) warnOnce('styles', '<html>', 'css-no-scope', __DEV__ && (() => PROSE['css-no-scope']()));
    return undefined;
  }
  const record = recordOf(tree);
  const memo = record.texts.get(value);
  const out = memo !== undefined && memo[0] === tokens ? memo[1] : scopeCss(value, 'vd', tokens);
  if (out === null) return undefined;
  if (__DEV__ && out.refused.length)
    console.warn(diagnostic('styles', `<${el.localName}>`, 'css-refused', __DEV__ && PROSE['css-refused'](out.refused.join(', '))));
  if (__DEV__) {
    /** A keyword written as a keyframes name (quoted it is a name): namespaced like any, which changes its uses. */
    const names = value.match(
      /@keyframes[ \t\r\n\f]+(?:none|default|initial|inherit|unset|revert(?:-layer)?|ease(?:-in|-out|-in-out)?|linear|step-(?:start|end)|infinite|alternate(?:-reverse)?|normal|reverse|forwards|backwards|both|running|paused)(?![\w-])/gi,
    );
    if (names) console.warn(diagnostic('styles', `<${el.localName}>`, 'css-keyframes-keyword', __DEV__ && PROSE['css-keyframes-keyword'](names.join(', '))));
  }
  if (out.css === '') return undefined;
  let entry = record.hashes.get(out.hash);
  if (entry === undefined) {
    record.hashes.set(out.hash, (entry = { text: value, css: out.css, users: 0, sheet: null, node: null }));
    deliver(tree, entry, out.hash);
  } else if (entry.text === '') entry.text = value;
  else if (__DEV__ && entry.text !== value)
    console.warn(diagnostic('styles', `<${el.localName}>`, 'css-collision', __DEV__ && PROSE['css-collision'](out.hash)));
  /** Remembered only once its rules are in the record, so it leaves with them (`retire`). */
  if (out !== memo?.[1]) record.texts.set(value, [tokens, out]);
  return count(el, tree, out.hash, entry);
};

/**
 * The server's apply: the rules as a `<style data-vera-css>` in the tree, once per hash, and the hash in the attribute.
 * Always a `<style>`, never an adopted sheet: an adopted sheet is not a node, so serialized markup never carries one
 * (and a browser used as the server has them). No `@scope` check: the server cannot know the client's engine, and an
 * engine without `@scope` drops the whole block as an unknown at-rule, styling nothing. The client takes the block over
 * on hydration (`held`).
 */
const serve = (el: Element, value: string, tokens: Readonly<Record<string, string>> | undefined) => {
  if (HASH.test(value)) return;
  const out = scopeCss(value, 'vd', tokens);
  if (out === null || out.css === '') return;
  const tree = treeOf(el);
  if (tree.querySelector(`style[${RULES}="${out.hash}"]`) === null) styleFor(tree, el.ownerDocument, out.css, out.hash);
  el.setAttribute('data-vd-css', out.hash);
};

/** The directive, with query tokens (each `--name` a length a `@media` or `@container` condition may use). */
export const scopedCssWith = (options: { tokens?: Readonly<Record<string, string>> } = {}) => ({
  name: 'css',
  value: 'literal' as const,
  docs: { summary: 'Scoped CSS for this element and its subtree; :scope is the element.', example: 'data-vd-css=":scope { padding: 1rem }"' },
  apply: (el: Element, value: string) => use(el, value, options.tokens),
  init: (el: Element, value: string) => instance(use(el, value, options.tokens)),
  ssr: (el: Element, value: string) => serve(el, value, options.tokens),
});

/** The directive with no query tokens: `wireDirectives([scopedCss])`. */
export const scopedCss = scopedCssWith();
