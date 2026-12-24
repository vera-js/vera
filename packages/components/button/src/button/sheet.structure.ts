/**
 * **<vera-button> with no look** (the `./structure` entry): the rules it works by, which hold under `data-vera-look="none"` too: the host is no box, and
 * a pending control draws its mark over its label. `sheet.ts` is these and the look; the build of `./structure` puts this file in its place
 * (`defaultRollupConfig`), so it exports the same names.
 */
import { FORCED, FRAMES, PULSES, TURNS, UNDER, UNSEEN } from './mark.js';

export const SHEET = '_$veraButtonStructure$';

const SPAN = '[data-vera-part="pending"][data-vera-button-mark]';

export const RULES =
  ':where([data-vera-button-host]:not([hidden])){display:contents}' +
  `:where([data-vera-button][data-vera-pending=""])${UNDER}` +
  `:where([data-vera-button][data-vera-pending=""]) > :where(:not([data-vera-part="pending"]))${UNSEEN}` +
  `:where(${SPAN}:not([hidden]))${TURNS}` +
  FRAMES +
  `@media (prefers-reduced-motion:reduce){:where(${SPAN})${PULSES}}` +
  `@media (forced-colors:active){:where(${SPAN})${FORCED}}`;
