/** **Development: what a rating lacks**, the tag or an element of the page's own, whose value is under `name`. */
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

export const warn = (subject: string, element: Element, value: string | null, name: string): void => {
  if (element.closest('[aria-hidden="true"]') === null && !element.textContent?.trim())
    console.warn(diagnostic('rating', subject, 'rating-no-text', __DEV__ && PROSE['rating-no-text']()));
  if (!value || Number.isNaN(Number(value))) console.warn(diagnostic('rating', subject, 'rating-no-value', __DEV__ && PROSE['rating-no-value'](name)));
};
