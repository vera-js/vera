/** **Development: a plain spinner that says nothing is named**, once each, after the time in which something around it may say that it is busy. */
import { underBusy } from '@verajs/hooks/announce';
import { isNews, plainStart, waitsOf, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { PLAIN } from './sheet.plain.js';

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

/** What to write in place of a `<vera-spinner>`. */
export const plainMarkup = (host: Element): string => {
  /** An empty label says nothing on the tag, and "Loading" as an empty wait. */
  const names = ([['label', 'data-vera-wait'], ['done-label', 'data-vera-done'], ['data-vera-look', 'data-vera-look']] as const).filter(([from]) => host.getAttribute(from)?.trim());
  const span = `${plainStart(host, host.ownerDocument.createElement('span'), 'data-vera-spinner', names)}</span>`;
  return host.hasAttribute('show-label') ? `${span}, with its words beside it as text of yours` : span;
};
