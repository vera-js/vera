/**
 * **`data-vd-css` for pages whose rules arrive with the markup** (`@verajs/styles/css-served`): a server, a build step
 * or an editor ran the scoping and wrote each element's hash into its attribute and the rules into a
 * `<style data-vera-css="<hash>">`. This entry has no pipeline: it takes those rules into the tree's record, counts the
 * elements using them, and removes them a frame after the last one leaves, sharing the record with the full entry
 * (`@verajs/styles/css`) so a page may load both.
 *
 *   wireDirectives([servedCss]);
 *   <style data-vera-css="9958e087f9fc7ad9">@scope ([data-vd-css="9958e087f9fc7ad9"]) { … }</style>
 *   <article data-vd-css="9958e087f9fc7ad9">…</article>
 *
 * A value that is CSS text rather than a hash styles nothing here; development says so once (`css-not-served`).
 */
import { warnOnce } from '@verajs/shared-utils';
import { count, HASH, held, instance, treeOf } from './css-record.js';
import { PROSE } from './diagnostics.js';

const use = (el: Element, value: string) => {
  if (!HASH.test(value)) {
    if (__DEV__ && value.trim() !== '') warnOnce('styles', '<html>', 'css-not-served', __DEV__ && (() => PROSE['css-not-served']()));
    return undefined;
  }
  const tree = treeOf(el);
  const entry = held(tree, value, el);
  return entry === undefined ? undefined : count(el, tree, value, entry);
};

/** The directive: `wireDirectives([servedCss])`. */
export const servedCss = {
  name: 'css',
  value: 'literal' as const,
  docs: { summary: 'Counts the users of scoped CSS a server wrote, and removes it after the last.', example: 'data-vd-css="9958e087f9fc7ad9"' },
  apply: use,
  /** For `@verajs/directives/core`. */
  init: (el: Element, value: string) => instance(use(el, value)),
};
