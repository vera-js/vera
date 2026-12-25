/** **Development: what is wrong with a slider**, the tag's or the page's own. Each code is named literally at its call. */
import { isNews, labelName, ownNodes, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { BOX, partOf, RANGE, VALUE_IN } from './mark.js';
import { numberOf, subjectOf } from './value.js';
import type { Served } from '../types.js';

/** The live regions that would speak a value text at every step. An `<output>` is one unless it says `aria-live="off"`. */
const LIVE = '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output:not([aria-live="off"])';

/** The warnings `host` calls for: what has the options. */
export const warn = (host: Element, served: Pick<Served, 'control' | 'high' | 'value'>): void => {
  const subject = subjectOf(host);
  const { control, high } = served;
  if (control === null) console.warn(diagnostic('range', subject, 'range-no-control', __DEV__ && PROSE['range-no-control']()));
  else if (labelName(control) === '' || (high !== null && labelName(high) === '')) console.warn(diagnostic('range', subject, 'range-no-name', __DEV__ && PROSE['range-no-name']()));
  if (ownNodes(host, 'input[type="range"]').length > 2) console.warn(diagnostic('range', subject, 'range-third-input', __DEV__ && PROSE['range-third-input']()));
  if (control !== null && high !== null && (numberOf(control.min, 0) !== numberOf(high.min, 0) || numberOf(control.max, 100) !== numberOf(high.max, 100)))
    console.warn(diagnostic('range', subject, 'range-two-scales', __DEV__ && PROSE['range-two-scales']()));
  if (served.value?.closest(LIVE)) console.warn(diagnostic('range', subject, 'range-live-value', __DEV__ && PROSE['range-live-value']()));
  if (served.value?.closest('label')) console.warn(diagnostic('range', subject, 'range-value-in-label', __DEV__ && PROSE['range-value-in-label']()));
};

/** The page's own sliders in `root`, as they come and change: one alone, or the box around two. */
export const watchRanges = (root: Document | ShadowRoot): void =>
  watchMarked(root, `[data-vera-range],${BOX}`, ['data-vera-range', 'type', 'min', 'max', VALUE_IN, 'for', 'id', 'aria-label', 'aria-labelledby', 'aria-live', 'role', 'title'], (element) => {
    if (element.closest('vera-range') !== null || element.localName.includes('-')) return;
    const box = element.matches(BOX);
    if (!box && element.matches(RANGE) && element.closest(BOX) !== null) return;
    if (!box && !element.matches(RANGE)) {
      if (isNews(element, '_$veraRangeSaid$', element.localName)) console.warn(diagnostic('range', '[data-vera-range]', 'range-wrong-element', __DEV__ && PROSE['range-wrong-element'](element.localName)));
      return;
    }
    const [control = null, high = null] = box ? ownNodes<HTMLInputElement>(element, RANGE) : [element as HTMLInputElement];
    const value = partOf(element);
    const now = [control === null || labelName(control), high === null || labelName(high), control?.min, high?.min, control?.max, high?.max, value?.closest('label') !== null, ownNodes(element, RANGE).length, value?.closest(LIVE) == null, element.getAttribute(VALUE_IN)].join('|');
    if (!isNews(element, '_$veraRangeSaid$', now)) return;
    warn(element, { control, high, value });
    if (value === null && element.hasAttribute(VALUE_IN)) console.warn(diagnostic('range', '[data-vera-range]', 'range-no-value', __DEV__ && PROSE['range-no-value'](element.getAttribute(VALUE_IN)!)));
  });
