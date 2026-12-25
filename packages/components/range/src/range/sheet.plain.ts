/** **The rules of `range.css`**, for the page's own slider (`./plain`): the look the tag adopts, and what of it the tag tells by an attribute of its own. */
import { LOOK } from './sheet.js';

export const RULES = LOOK.replace(':is([orientation="vertical"],[data-vera-orientation="vertical"])', '[data-vera-orientation="vertical"]');
