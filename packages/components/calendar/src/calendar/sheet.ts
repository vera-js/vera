/**
 * **<vera-calendar>'s look**, adopted into the host's own root, every selector `:where()` so a page's rule wins: in a document any in no layer, in a shadow
 * root any with a weight. `data-vera-look="none"` on the host drops all of it.
 *
 * Nothing is told by color alone: the chosen day is a filled box in bold, today is underlined, and a day that cannot be
 * chosen is struck through. Forced colors drop fills, so there the chosen day names its system colors. Nothing moves,
 * so there is nothing for reduced motion to stop.
 */
import { ACCENT, ACCENT_FG, FG, FG_MUTED, FOCUS, HOVER, RADIUS } from '@verajs/components-utils';

export const SHEET = '_$veraCalendar$';

const HOST = ':where([data-vera-calendar]:not([data-vera-look="none"]))';
const part = (name: string, state = ''): string => `${HOST} :where([data-vera-part="${name}"]${state})`;
const buttons = (state = ''): string => `${HOST} :where(:is([data-vera-part="previous"],[data-vera-part="next"])${state})`;
/** WCAG 2.5.8's 24px at least, and larger with the text. */
const SIDE = 'inline-size:max(24px,2.25em);block-size:max(24px,2.25em);padding:0';

export const LOOK =
  `${HOST}{display:block;inline-size:fit-content;color:${FG}}` +
  `${part('header')}{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-block-end:4px}` +
  `${part('heading')}{font-weight:600;text-align:center}` +
  `${buttons()}{${SIDE};border:0;background:none;color:inherit;font:inherit;border-radius:${RADIUS};cursor:pointer;touch-action:manipulation}` +
  `${buttons(':hover')}{background:${HOVER}}` +
  `${buttons(':is([aria-disabled="true"],:disabled)')}{opacity:.4;background:none;cursor:default}` +
  /** Several months: each has its name over it, and the two buttons stand on that line, at its ends. The one title is for the ear. */
  `${part('header', '[data-several]')}{block-size:max(24px,2.25em);margin-block-end:calc(-1 * max(24px,2.25em))}` +
  `${part('header', ':is([data-several],[data-menus])')} :where([data-vera-part="heading"]){position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}` +
  `${part('header', '[data-several]')} :where(button){position:relative}` +
  `${part('menus')}{display:flex;gap:4px}` +
  /** A size and not a least size: WebKit on macOS puts its own least height on a <select> it draws. */
  `${part('menus')} :where(select){block-size:max(24px,2.25em);border:0;background:none;color:inherit;font:inherit;font-weight:600;border-radius:${RADIUS};cursor:pointer}` +
  `${part('menus')} :where(select:hover){background:${HOVER}}` +
  `${part('menus')} :where(select:disabled){opacity:.4;background:none;cursor:default}` +
  /** The engine draws the list on its own ground, so its text is not the page's. */
  `${part('menus')} :where(option){color:CanvasText;background:Canvas}` +
  `${part('menus')} :where(select:focus-visible){outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${part('months')}{display:flex;flex-wrap:wrap;gap:8px 24px}` +
  `${part('caption')}{font-weight:600;line-height:max(24px,2.25em)}` +
  `${part('grid')}{border-collapse:separate;border-spacing:2px;font-variant-numeric:tabular-nums}` +
  `${part('weekday')}{font-size:.8em;font-weight:400;color:${FG_MUTED};padding:4px 0}` +
  `${part('week')}{${SIDE};font-size:.8em;font-weight:400;color:${FG_MUTED};text-align:center;border-inline-end:1px solid}` +
  `${HOST} :where(td){box-sizing:border-box;${SIDE};text-align:center}` +
  `${part('day')}{border-radius:${RADIUS};cursor:pointer;user-select:none}` +
  `${part('day', '[data-weekend]')}{color:${FG_MUTED}}` +
  `${part('day', ':hover')}{background:${HOVER}}` +
  `${part('day', '[aria-current="date"]')}{font-weight:600;text-decoration:underline 2px;text-underline-offset:.25em}` +
  `${part('day', '[aria-disabled="true"]')}{color:${FG_MUTED};text-decoration:line-through;background:none;cursor:default}` +
  `${part('day', '[aria-current="date"][aria-disabled="true"]')}{text-decoration:underline line-through}` +
  `${part('day', '[aria-selected="true"]')}{background:${ACCENT};color:${ACCENT_FG};font-weight:700}` +
  /** A day's note stands under its number, in the box it had: a note moves no other day. A dot where it has no text. */
  `${part('day', '[data-note]')}{position:relative;padding-block-end:.6em;line-height:1.2}` +
  `${part('day', '[data-note]')}::after{position:absolute;inset-inline:0;inset-block-end:2px;font-size:.6em;font-weight:400;line-height:1;white-space:nowrap;overflow:hidden}` +
  `${part('day', '[data-note=""]')}::after{content:"•"}` +
  /** The days between a range's ends are joined by two lines, dashed while the range is not made yet. */
  `${part('day', '[data-range~="middle"]')}{background:${HOVER};color:inherit;font-weight:400;border-radius:0;border-block:2px solid ${ACCENT}}` +
  `${part('day', '[data-range~="preview"]')}{border-block:2px dashed ${ACCENT}}` +
  `${part('day', ':focus-visible')},${buttons(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  '@media (forced-colors:active){' +
  `${part('day', '[aria-disabled="true"]')}{color:GrayText}` +
  `${part('day', '[aria-selected="true"]')}{forced-color-adjust:none;background:Highlight;color:HighlightText}` +
  `${part('day', '[data-range~="middle"]')}{background:Canvas;color:CanvasText;border-block-color:Highlight}` +
  `${part('day', ':focus-visible')},${buttons(':focus-visible')}{outline-color:CanvasText}}` +
  /* From here on, what holds with the look off too. */
  /** A note's text is the page's own word on the day; on a line of its own, or a note of 2 on day 3 would read 32. */
  ':where([data-vera-calendar] td[data-note]:not([data-note=""]))::after{content:attr(data-note);display:block}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-calendar][hidden]:not([hidden="until-found"])){display:none}';
