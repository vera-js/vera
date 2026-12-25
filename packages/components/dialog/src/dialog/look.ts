/** **The dialog's look, by form** (`Form`): `styles.ts` is the element's, and `dialog.css` has the plain form's beside it. */
import { BORDER, FG, RADIUS, SHADOW, SHOWN, SURFACE } from '@verajs/components-utils';
import { HANDLE, sided } from './styles.structure.js';
import type { Form } from '../types.js';

const LOOK = ':not([data-vera-look="none"])';

/**
 * The slide of a drawer, for the marks `on` selects: it is off its own edge while closed. `translate` is physical, so right to left each takes the other's.
 * Of the look, as its transition is: without one the drawer would jump off its edge at once, whatever a page fades.
 */
const slides = ({ at: dialog }: Form, on: (edge: string) => string): string => {
  const at = (edge: string, rest: string): string => dialog(LOOK + on(edge), rest);
  const off = (state: string): string =>
    `${at('bottom', state)}{translate:0 100%}${at('top', state)}{translate:0 -100%}${at('end', state)},${at('start', `${state}:dir(rtl)`)}{translate:100% 0}${at('start', `${state}:dir(ltr)`)},${at('end', `${state}:dir(rtl)`)}{translate:-100% 0}`;
  return `${off(':not([open])')}@starting-style{${off('[open]')}}`;
};

export const lookOf = (form: Form): string => {
  const look = (rest = ''): string => form.at(LOOK, rest);
  return (
  `${look(` > :where([data-vera-part="handle"]${SHOWN})`)}{display:grid;place-items:center;block-size:24px;margin-block:-16px 8px}` +
  `${look(`${HANDLE}::before`)}{content:"";inline-size:36px;block-size:4px;border-radius:2px;background:${BORDER}}` +
  `@media (forced-colors:active){${look(`${HANDLE}::before`)}{background:CanvasText}}` +
  `${look()}{box-sizing:border-box;max-inline-size:min(32rem,calc(100vw - 32px));max-block-size:calc(100dvh - 32px);` +
  `padding:24px;border:1px solid ${BORDER};border-radius:calc(${RADIUS} + 4px);` +
  `background:${SURFACE};color:${FG};box-shadow:${SHADOW}}` +
  `${look(`::backdrop`)}{background:var(--vera-dialog-backdrop,rgb(0 0 0/.45));backdrop-filter:blur(2px)}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${look()},${look(`::backdrop`)}{transition:opacity 160ms ease,translate 160ms ease,display 160ms allow-discrete,overlay 160ms allow-discrete}` +
  `${look(`:not([open])`)},${look(`:not([open])::backdrop`)}{opacity:0}` +
  `@starting-style{${look(`[open]`)},${look(`[open]::backdrop`)}{opacity:0}}` +
  sided(form, slides) +
  '}'
  );
};
