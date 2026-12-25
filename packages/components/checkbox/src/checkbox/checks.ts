/** **Development: each input with our mark is looked at once it is in the page**, and again as its marks or its words change. */
import { isNews, labelName, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

const SUBJECT = '[data-vera-checkbox]';

const look = (element: Element): void => {
  const input = element as HTMLInputElement;
  const wrong = input.localName !== 'input' || input.type !== 'checkbox' ? 'checkbox-wrong-element' : labelName(input) === '' ? 'checkbox-no-name' : '';
  /** The tag marks its own input, and says what is wrong with it. */
  if (input.closest('vera-checkbox') !== null || !isNews(input, '_$veraCheckboxSaid$', wrong) || wrong === '') return;
  if (wrong === 'checkbox-wrong-element') console.warn(diagnostic('checkbox', SUBJECT, 'checkbox-wrong-element', __DEV__ && PROSE['checkbox-wrong-element'](input.localName)));
  else console.warn(diagnostic('checkbox', SUBJECT, 'checkbox-no-name', __DEV__ && PROSE['checkbox-no-name']()));
};

export const watchMarks = (root: Document | ShadowRoot): void => watchMarked(root, SUBJECT, ['data-vera-checkbox', 'type', 'for', 'id', 'aria-label', 'aria-labelledby', 'title'], look);
