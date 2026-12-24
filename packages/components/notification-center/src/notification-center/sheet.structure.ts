/**
 * **<vera-notification-center> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the popup's place under its button and its scroll, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { crossedRules, PLACING } from '@verajs/components-utils';

export const SHEET = '_$veraNotificationCenterStructure$';

export const RULES =
  /** `inset:auto` waits for the engine's support: without it the popover keeps the platform's own centered place. */
  '@supports (position-anchor:--a){:where([data-vera-notification-center="popup"][popover]){position:fixed;inset:auto;margin:4px 0;position-anchor:var(--_vera-notification-center-anchor)}' +
  `:where([data-vera-notification-center="popup"][popover]${PLACING}){` +
  /** The second by the popover's own direction: the first reads the page's, which a part of it may differ from. An engine without `self-` keeps the first. */
  'position-area:block-end span-inline-start;position-area:self-block-end span-self-inline-start;position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline}' +
  /** It runs the other way than the page. */
  `${crossedRules('[data-vera-notification-center="popup"]', 'block-end', false, true)}}` +
  ':where([data-vera-notification-center="popup"][popover]){box-sizing:border-box;max-inline-size:calc(100vi - 8px);max-block-size:min(32em,100dvb - 8px);overflow:auto;overscroll-behavior:contain}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-notification-center-host][hidden]:not([hidden="until-found"]),[data-vera-notification-center][hidden]:not([hidden="until-found"])){display:none}';
