/** **Development: what a code input lacks**, the tag's or the page's own. Each code is named literally at its call. */
import { isNews, labelName, watchMarked } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { HOST, INPUT } from './mark.js';

/** No length, no `autocomplete` and no name. */
export const lacks = (input: HTMLInputElement): readonly boolean[] => [input.maxLength <= 0, !/\bone-time-code\b/i.test(input.getAttribute('autocomplete') ?? ''), labelName(input) === ''];

export const warnLacks = (subject: string, [length, autocomplete, name]: readonly boolean[]): void => {
  if (length) console.warn(diagnostic('otp-input', subject, 'otp-input-no-maxlength', __DEV__ && PROSE['otp-input-no-maxlength']()));
  if (autocomplete) console.warn(diagnostic('otp-input', subject, 'otp-input-no-autocomplete', __DEV__ && PROSE['otp-input-no-autocomplete']()));
  if (name) console.warn(diagnostic('otp-input', subject, 'otp-input-unnamed', __DEV__ && PROSE['otp-input-unnamed']()));
};

const SUBJECT = '[data-vera-otp-input]';
/** The longest that `otp-input.css` has boxes for. */
const LONGEST = 12;

const look = (element: Element): void => {
  if (element.closest(`${HOST},vera-otp-input`) !== null) return;
  if (element.localName !== 'input') {
    if (isNews(element, '_$veraOtpInputSaid$', element.localName)) console.warn(diagnostic('otp-input', SUBJECT, 'otp-input-wrong-element', __DEV__ && PROSE['otp-input-wrong-element'](element.localName)));
    return;
  }
  const input = element as HTMLInputElement;
  const number = input.type === 'number';
  const wrong = lacks(input);
  if (!isNews(input, '_$veraOtpInputSaid$', [number, input.maxLength, ...wrong].join())) return;
  if (number) return console.warn(diagnostic('otp-input', SUBJECT, 'otp-input-number', __DEV__ && PROSE['otp-input-number']()));
  warnLacks(SUBJECT, wrong);
  if (input.maxLength > LONGEST) console.warn(diagnostic('otp-input', SUBJECT, 'otp-input-long', __DEV__ && PROSE['otp-input-long'](quoted(String(input.maxLength)))));
};

export const watchCodes = (root: Document | ShadowRoot): void =>
  watchMarked(root, `${INPUT},${SUBJECT}`, ['data-vera-otp-input', 'type', 'maxlength', 'autocomplete', 'for', 'id', 'aria-label', 'aria-labelledby', 'title'], look);
