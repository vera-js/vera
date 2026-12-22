/**
 * **The `.` entry: registers <vera-scheduler>.** The guard runs before core's `define`: a tag another copy already holds
 * is left to it, with a development warning, so two copies on one page never throw the app down.
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { options, setup } from './element.js';
import type { SchedulerHost } from './element.js';
import type { SchedulerMoveDetail, SchedulerPickDetail, SchedulerResizeDetail, SchedulerSelectDetail, SchedulerDropDetail, SchedulerRangeDetail } from './types.js';

if (!customElements.get(options.tag) || (__DEV__ && (customElements.get(options.tag) as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) define(options, setup);
else if (__DEV__ && typeof console !== 'undefined')
  console.warn(diagnostic('scheduler', `<${options.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/scheduler', 'element')));

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down and under hot. */
export const element = customElements.get(options.tag);

export type { SchedulerHost } from './element.js';
export type { SchedulerDropDetail, SchedulerMoveDetail, SchedulerPickDetail, SchedulerPlace, SchedulerRangeDetail, SchedulerReason, SchedulerResizeDetail, SchedulerSelectDetail } from './types.js';

declare global {
  /**
   * Types `document.createElement('vera-scheduler')`, `querySelector` and a TSX element's handlers (`e.currentTarget`).
   * Under a stand-down (another copy already holds the tag) the type is still this copy's; the two can differ by a version.
   */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    'vera-scheduler': SchedulerHost;
  }
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    schedulermove: CustomEvent<SchedulerMoveDetail>;
    schedulerpick: CustomEvent<SchedulerPickDetail>;
    schedulerresize: CustomEvent<SchedulerResizeDetail>;
    schedulerselect: CustomEvent<SchedulerSelectDetail>;
    schedulerdrop: CustomEvent<SchedulerDropDetail>;
    schedulerrange: CustomEvent<SchedulerRangeDetail>;
  }
}
