/** **Development: each input with our mark is looked at once it is in the page**, and again as its marks or its words change. */
import { isNews, labelName, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

const SUBJECT = '[data-vera-switch]';

const wrongWith = (input: HTMLInputElement): string => {
  if (input.localName !== 'input' || input.type !== 'checkbox') return 'switch-wrong-element';
  /** The platform's own `switch` says it too, where the engine has it. */
  if (input.getAttribute('role') !== 'switch' && !(input.hasAttribute('switch') && 'switch' in input)) return 'switch-no-role';
  return labelName(input) === '' ? 'switch-no-name' : '';
};
const look = (element: Element): void => {
  const input = element as HTMLInputElement;
  const wrong = wrongWith(input);
  /** The tag marks its own input, and says what is wrong with it. */
  if (input.closest('vera-switch') !== null || !isNews(input, '_$veraSwitchSaid$', wrong)) return;
  if (wrong === 'switch-wrong-element') console.warn(diagnostic('switch', SUBJECT, 'switch-wrong-element', __DEV__ && PROSE['switch-wrong-element'](input.localName)));
  else if (wrong === 'switch-no-role') console.warn(diagnostic('switch', SUBJECT, 'switch-no-role', __DEV__ && PROSE['switch-no-role']()));
  else if (wrong === 'switch-no-name') console.warn(diagnostic('switch', SUBJECT, 'switch-no-name', __DEV__ && PROSE['switch-no-name']()));
};

export const watchMarks = (root: Document | ShadowRoot): void => watchMarked(root, SUBJECT, ['data-vera-switch', 'type', 'role', 'switch', 'for', 'id', 'aria-label', 'aria-labelledby', 'title'], look);
