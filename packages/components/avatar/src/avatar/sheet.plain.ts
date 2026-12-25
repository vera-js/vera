/** **The rules of `avatar.css`**, for an element of the page's own (`./plain`): the look the tag adopts, keyed on what the page writes. */
import { PLAIN } from './picture.js';
import { LOOK } from './sheet.js';

export const RULES = LOOK.replaceAll('[data-vera-avatar-host]', PLAIN)
  .replaceAll('[scale=', '[data-vera-avatar=')
  .replaceAll('[shape=', '[data-vera-shape=')
  .replaceAll('[data-status=', '[data-vera-status=')
  /** Its picture has its size and its crop before any script runs. */
  .replace('img[data-vera-avatar]:is(', 'img:not([data-vera-part="status"] *):is(');
