/** **Development: each bar with our mark is looked at once it is in the page**, and again as its marks or its words change. */
import { holdsMarkup, isNews, labelName, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { VALUE_IN } from './sheet.plain.js';
import { LIVE } from './value.js';

const SUBJECT = '[data-vera-progress]';

const look = (element: Element): void => {
  /** The tag marks its own bar and value text, and says what is wrong with them. */
  if (element.closest('vera-progress') !== null) return;
  const id = element.getAttribute(VALUE_IN);
  const value = id === null ? null : (element.getRootNode() as Document | ShadowRoot).getElementById(id);
  const wrong = element.localName !== 'progress' ? 'wrong-element' : labelName(element as HTMLProgressElement) === '' ? 'no-name' : id !== null && value === null ? 'no-value' : value?.closest(LIVE) ? 'live-value' : value !== null && holdsMarkup(value) ? 'value-markup' : '';
  if (!isNews(element, '_$veraProgressSaid$', wrong)) return;
  if (wrong === 'wrong-element') console.warn(diagnostic('progress', SUBJECT, 'progress-wrong-element', __DEV__ && PROSE['progress-wrong-element'](element.localName)));
  else if (wrong === 'no-name') console.warn(diagnostic('progress', SUBJECT, 'progress-no-name', __DEV__ && PROSE['progress-no-name']()));
  else if (wrong === 'no-value') console.warn(diagnostic('progress', SUBJECT, 'progress-no-value', __DEV__ && PROSE['progress-no-value'](id!)));
  else if (wrong === 'live-value') console.warn(diagnostic('progress', SUBJECT, 'progress-live-value', __DEV__ && PROSE['progress-live-value']()));
  else if (wrong === 'value-markup') console.warn(diagnostic('progress', SUBJECT, 'progress-value-markup', __DEV__ && PROSE['progress-value-markup']()));
};

export const watchMarks = (root: Document | ShadowRoot): void => watchMarked(root, SUBJECT, ['data-vera-progress', VALUE_IN, 'for', 'id', 'aria-label', 'aria-labelledby', 'aria-live', 'role', 'title'], look);
