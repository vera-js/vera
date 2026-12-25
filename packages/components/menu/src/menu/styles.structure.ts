/**
 * **<vera-menu> with no look** (the `./structure` entry): its place, which holds under `data-vera-look="none"` too. `styles.ts` is this and the look;
 * the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 *
 * **Placement is CSS only.** The container is a popover in the top layer, anchored by a per-instance anchor name the
 * element writes on the trigger (or on its one point node: at the pointer in context mode, over a transformed trigger) and hands over in `--_vera-menu-anchor`:
 * under the trigger at its inline start, flipping to the other block or inline side when it does not fit, its block size
 * clamped to the viewport and scrolling. Where an engine lacks anchor positioning the popover keeps the platform's own
 * centered placement.
 */
import { crossedRules, PLACING } from '@verajs/components-utils';

export const SHEET = '_$veraMenuStructure$';

/** The page's own menu, and the tag's list, which its host marks. */
export const MENU = ':where([data-vera-menu][popover])';
/** The script writes it on a submenu it finds with none, and as the tag's `data-placement` says. */
export const SUB = `${MENU}:where([data-vera-placement="inline-end"])`;

export const RULES =
  '@supports (position-anchor:--a){' +
  `${MENU}{position:fixed;inset:auto;margin:4px 0;position-anchor:var(--_vera-menu-anchor);max-block-size:calc(100dvh - 16px);overflow-y:auto}` +
  `${MENU}:where(${PLACING}){position-area:block-end span-inline-end;position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline}` +
  /** A submenu: beside its item, its top level with it, else on the other side, else under it. The look says what its own padding and edge add above the first item. */
  `${SUB}{margin:var(--_vera-menu-edge,0) 2px}${SUB}:where(${PLACING}){position-area:inline-end span-block-end;position-try-fallbacks:flip-inline,flip-block,flip-block flip-inline,block-end span-inline-end}` +
  /** It runs the other way than the page. */
  `${crossedRules(MENU, 'block-end', false, false, (side) => `[data-vera-placement="${side}"]`)}}`;
