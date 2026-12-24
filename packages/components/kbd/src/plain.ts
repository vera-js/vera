/**
 * **The `./plain` entry: your own `<kbd data-vera-kbd data-vera-keys="Mod+K">`, spelled as the reader's platform spells it, with no element of ours around it and no core.**
 * The look is `kbd.css`, which the page links. The rule that speaks a symbol's word is adopted here, so it holds with no look too. Importing this serves the document (its
 * one side effect); `adopt(root)` a shadow root. One that is added later is heard by the start of an animation of nothing, a frame after it is in the page.
 */
import { adoptRules, adoptText, watchText, type PlainText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { warn } from './kbd/checks.js';
import { readerOr, spellKeys } from './kbd/spell.js';
import { COMBO, WORDS } from './kbd/words.js';

export { platformOf, spellKeys } from './kbd/spell.js';
export type { Platform, SpelledKey } from './kbd/spell.js';

const MARK = 'data-vera-kbd';
const KEYS = 'data-vera-keys';
const PLATFORM = 'data-vera-platform';
const SUBJECT = `[${MARK}]`;

const write = (combo: HTMLElement): void => {
  const doc = combo.ownerDocument;
  const platform = readerOr(combo.getAttribute(PLATFORM), doc);
  const spelled = spellKeys(combo.getAttribute(KEYS) ?? '', platform);
  /** The text the page wrote is better than nothing. */
  if (spelled.length === 0) return;
  /** Keycaps in a fixed order, whatever the page's direction: Apple's symbols would take the sentence's. */
  if (!combo.hasAttribute('dir')) combo.dir = 'ltr';
  const next = combo.cloneNode();
  spelled.forEach(({ text, word }, index) => {
    const key = doc.createElement('kbd');
    key.setAttribute('data-vera-part', 'key');
    key.setAttribute(MARK, '');
    if (word === null) key.textContent = text;
    else {
      key.setAttribute('data-vera-word', word);
      const symbol = key.appendChild(doc.createElement('span'));
      symbol.setAttribute('aria-hidden', 'true');
      symbol.textContent = text;
    }
    if (index > 0 && platform !== 'apple') next.appendChild(doc.createTextNode('+'));
    next.appendChild(key);
  });
  if (!next.isEqualNode(combo)) combo.replaceChildren(...next.childNodes);
};

const TEXT: PlainText<HTMLElement> = { key: '_$veraKbdPlain$', heard: 'vera-kbd-heard', selector: COMBO, tag: 'vera-kbd', names: [KEYS, PLATFORM], write };

/** Serves `root` (a document or a shadow root); asked again, what was added since. `kbd.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (!adoptText(root, TEXT)) return;
  adoptRules(root, WORDS);
  if (__DEV__)
    watchText(
      root,
      MARK,
      TEXT,
      (combo) => warn(SUBJECT, combo.getAttribute(KEYS) ?? '', KEYS, combo.getAttribute(PLATFORM), PLATFORM),
      /** A `<kbd>` that says no keys is one key. */
      (element) => element.localName === 'kbd' || console.warn(diagnostic('kbd', SUBJECT, 'kbd-wrong-element', __DEV__ && PROSE['kbd-wrong-element'](element.localName))),
    );
};

if (typeof document !== 'undefined') adopt(document);
