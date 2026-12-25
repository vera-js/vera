/**
 * **The `./plain` entry: your own `<data data-vera-format-number>` as a number, a currency, a unit or a percentage in the page's language, with no element of ours around it and no core.**
 * What the tag has as attributes is on the element itself, each with `data-vera-` before it. Importing this serves the document (its one side effect); `adopt(root)` a shadow
 * root. One that is added later is heard by the start of an animation of nothing, a frame after it is in the page, so nothing watches the page for it.
 */
import { adoptText, watchText, type PlainText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { createWriter, NAMES, warnData, warnOptions } from './format-number/text.js';

const MARK = 'data-vera-format-number';
const PREFIX = 'data-vera-';
const SUBJECT = `[${MARK}]`;

const textOf = (): PlainText<HTMLDataElement> => {
  /** One for the root: a list asked for alike builds one formatter. */
  const write = createWriter(PREFIX);
  return {
    key: '_$veraFormatNumberPlain$',
    heard: 'vera-format-number-heard',
    selector: `data${SUBJECT}`,
    tag: 'vera-format-number',
    names: ['value', ...NAMES.map((name) => `${PREFIX}${name}`)],
    write: (data) => write(data, data),
  };
};

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => {
  const text = textOf();
  const first = adoptText(root, text);
  if (__DEV__ && first)
    watchText(
      root,
      MARK,
      text,
      (data) => {
        warnData(SUBJECT, data);
        warnOptions(SUBJECT, data, PREFIX);
      },
      (element) => console.warn(diagnostic('format-number', SUBJECT, 'format-number-wrong-element', __DEV__ && PROSE['format-number-wrong-element'](element.localName))),
    );
};

if (typeof document !== 'undefined') adopt(document);
