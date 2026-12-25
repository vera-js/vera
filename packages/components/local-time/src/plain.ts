/**
 * **The `./plain` entry: your own `<time data-vera-local-time>` in the reader's zone and the page's language, with no element of ours around it and no core.**
 * What the tag has as attributes is on the element itself, each with `data-vera-` before it. Importing this serves the document (its one side effect); `adopt(root)` a shadow
 * root. One that is added later is heard by the start of an animation of nothing, a frame after it is in the page, so nothing watches the page for it.
 */
import { adoptText, watchText, type PlainText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { createWriter, NAMES, warnOptions, warnTime } from './local-time/text.js';

const MARK = 'data-vera-local-time';
const PREFIX = 'data-vera-';
const SUBJECT = `[${MARK}]`;

const textOf = (): PlainText<HTMLTimeElement> => {
  /** One for the root: a list asked for alike builds one formatter. */
  const write = createWriter(PREFIX);
  return {
    key: '_$veraLocalTimePlain$',
    heard: 'vera-local-time-heard',
    selector: `time${SUBJECT}`,
    tag: 'vera-local-time',
    names: ['datetime', ...NAMES.map((name) => `${PREFIX}${name}`)],
    write: (time) => write(time, time),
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
      (time) => {
        warnTime(SUBJECT, time);
        warnOptions(SUBJECT, time, time, PREFIX);
      },
      (element) => console.warn(diagnostic('local-time', SUBJECT, 'local-time-wrong-element', __DEV__ && PROSE['local-time-wrong-element'](element.localName))),
    );
};

if (typeof document !== 'undefined') adopt(document);
