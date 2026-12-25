/**
 * **The look for the page's own `<fieldset data-vera-radio-group>`** (`./plain`): the tag's, with the fieldset as the host itself and each attribute of the tag's under its name there. The
 * script has no part in it.
 */
import { RULES as LOOK } from './sheet.js';

const HOST = 'fieldset[data-vera-radio-group]';
const renamed = LOOK.replaceAll('[data-vera-radio-group]:not(fieldset,[data-vera-look="none"])', `${HOST}:not([data-vera-look="none"])`)
  .replaceAll('[appearance=', '[data-vera-appearance=')
  .replaceAll('[orientation=', '[data-vera-orientation=')
  .replaceAll(':not([readonly])', ':not([data-vera-readonly]:not([data-vera-readonly="false"]))')
  .replaceAll('[readonly]', '[data-vera-readonly]:not([data-vera-readonly="false"])');
/** What is said of a fieldset in the host is said of the host. */
export const RULES = renamed.replaceAll(') :where(fieldset', '):where(fieldset');
