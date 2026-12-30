/** **Development: a plain spinner that says nothing is named**, once each, after the time in which something around it may say that it is busy. */
import { underBusy } from '@verajs/hooks/announce';
import { isNews, waitsOf, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { PLAIN } from './mark.js';

const SUBJECT = '[data-vera-spinner]';
/** The hook's own settle window, so a late owner counts. */
export const SILENT_MS = 150;

/** In a button that waits, which says "Loading" with no words of its own; `<vera-button>` says nothing with an empty `pending-label`. */
export const buttonSays = (element: Element): boolean => {
  if (element.closest(waitsOf('[data-vera-button]')) !== null) return true;
  const button = element.closest('[data-vera-pending]')?.closest('[data-vera-button-host]');
  return button != null && button.getAttribute('pending-label') !== '';
};

const silent = (spinner: Element): void => {
  if (!spinner.isConnected || spinner.hasAttribute('data-vera-wait') || underBusy(spinner) || buttonSays(spinner)) return;
  if (isNews(spinner, '_$veraSpinnerSaid$', 'silent')) console.warn(diagnostic('spinner', SUBJECT, 'spinner-silent', __DEV__ && PROSE['spinner-silent']()));
};
const look = (spinner: Element): void => {
  if (!spinner.hasAttribute('data-vera-wait')) spinner.ownerDocument.defaultView?.setTimeout(silent, SILENT_MS, spinner);
};
export const watchMarks = (root: Document | ShadowRoot): void => watchMarked(root, PLAIN, ['data-vera-spinner', 'data-vera-wait'], look);
