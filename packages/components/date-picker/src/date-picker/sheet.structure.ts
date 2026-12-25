/**
 * **<vera-date-picker> with no look** (the `./structure` entry): the calendar's place under the input, which holds under `data-vera-look="none"` too.
 * `sheet.ts` is this and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { crossedRules, PLACING } from '@verajs/components-utils';

export const SHEET = '_$veraDatePickerStructure$';

export const RULES =
  /** `inset:auto` waits for the engine's support: without it the popover keeps the platform's own centered place. */
  '@supports (position-anchor:--a){:where([data-vera-date-picker-part="popup"]){position:fixed;inset:auto;margin:4px 0;position-anchor:var(--_vera-date-picker-anchor)}' +
  `:where([data-vera-date-picker-part="popup"]${PLACING}){` +
  /** The second by the popover's own direction: the first reads the page's, which a part of it may differ from. An engine without `self-` keeps the first. */
  'position-area:block-end span-inline-end;position-area:self-block-end span-self-inline-end;position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline}' +
  /** It runs the other way than the page. */
  `${crossedRules('[data-vera-date-picker-part="popup"]', 'block-end')}}` +
  ':where([data-vera-date-picker-part="popup"]){box-sizing:border-box;max-inline-size:calc(100vi - 8px);max-block-size:calc(100dvb - 8px);overflow:auto}' +
  ':where([data-vera-date-picker-part="input"])::-webkit-calendar-picker-indicator{display:none}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-date-picker][hidden]:not([hidden="until-found"]),[data-vera-date-picker-part="trigger"][hidden]:not([hidden="until-found"])){display:none}';
