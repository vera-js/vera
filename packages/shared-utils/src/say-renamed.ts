import { warnOnce } from './diagnostic.js';
import * as SHARED from './diagnostics.js';

/** An option that has a new name: the elements it is written on, the name before, and what to write (`data-vera-` before the rest of the name, if left out). */
export type Renamed = readonly [on: string, before: string, now?: string];

/**
 * **DEVELOPMENT ONLY: names the new word for each option written by the one before it, once for a page.** Read once, after the page has loaded:
 * markup that comes later is served by the old names all the same, and is not looked for.
 *
 * @param root Where the package's look was adopted
 * @param area The package, as its other messages say it
 */
export const sayRenamed = (root: Document | ShadowRoot, area: string, options: readonly Renamed[]): void => {
  const doc = root.ownerDocument ?? (root as Document);
  const win = doc.defaultView;
  if (win == null) return;
  const look = (): void => {
    for (const [on, before, now = `data-vera-${before.slice('data-'.length)}`] of options) {
      const found = root.querySelector(`${on}[${before}]`);
      if (found !== null) warnOnce(area, `<${found.localName}>`, 'attribute-renamed', __DEV__ && SHARED.attributeRenamed(before, now), `${area} ${before}`);
    }
  };
  if (doc.readyState === 'complete') look();
  else win.addEventListener('load', look, { once: true });
};
