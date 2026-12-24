/**
 * **<vera-toast> with no look** (the `./structure` entry): the region's place in the top layer, the way a leaving toast goes, and the
 * toasts that wait or are closed, which hold under `data-vera-look="none"` too.
 * `sheet.ts` is this and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { FOCUS } from '@verajs/components-utils';

export const SHEET = '_$veraToastStructure$';

export const REGION = '[data-vera-toast]';
export const TOAST = '[data-vera-toast-state]';

/** How far a leaving toast travels toward its stack's own edge: its own width (or height) by default. */
const FAR = 'var(--vera-toast-distance,100%)';

/** The distance from one edge of the screen, outside its unsafe area. */
const edge = (side: 'top' | 'bottom' | 'left' | 'right'): string => `max(1rem,env(safe-area-inset-${side},0px))`;

export const RULES =
  `:where(${REGION}:popover-open){display:flex;flex-direction:column;position:fixed;inset:auto;margin:0;padding:0;border:0;` +
  'background:none;color:inherit;overflow:visible;box-sizing:border-box;pointer-events:none;outline-offset:4px;' +
  `inline-size:min(24rem,calc(100vw - 2rem));inset-block-end:${edge('bottom')};inset-inline-end:${edge('right')}}` +
  `:where(${REGION}:focus-visible){outline:2px solid ${FOCUS}}` +
  `:where(${REGION}[placement^="top"]:popover-open){inset-block:${edge('top')} auto;flex-direction:column-reverse}` +
  `:where(${REGION}[placement$="start"]:popover-open){inset-inline:${edge('left')} auto}` +
  `:where(${REGION}:is([placement="top"],[placement="bottom"]):popover-open){inset-inline:0;margin-inline:auto}` +
  `:where(${REGION}>${TOAST}){pointer-events:auto;flex:none;touch-action:pan-y}` +
  /**
   * A leaving toast goes out toward its stack's own edge, then gives back its height, so the toasts beside it close the
   * gap by layout: a bottom stack drops down, a top stack falls up. The end corner goes right (left right to left), the
   * start corner the other way, a centered stack off its own edge. The height is the element's one measurement, at close
   * (`--_vera-toast-height`): a height of auto is not animated by every engine served.
   */
  `:where(${REGION}){--_vera-toast-out:${FAR} 0}` +
  `:where(${REGION}:dir(rtl)),:where(${REGION}[placement$="start"]){--_vera-toast-out:calc(-1*${FAR}) 0}` +
  `:where(${REGION}[placement$="start"]:dir(rtl)){--_vera-toast-out:${FAR} 0}` +
  `:where(${REGION}[placement="bottom"]){--_vera-toast-out:0 ${FAR}}` +
  `:where(${REGION}[placement="top"]){--_vera-toast-out:0 calc(-1*${FAR})}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  `${REGION}>${TOAST}:is([data-vera-toast-state="waiting"],[data-vera-toast-state="closed"]){display:none!important}`;
