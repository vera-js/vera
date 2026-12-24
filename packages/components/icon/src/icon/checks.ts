/** **Development: what is wrong with an icon**, the tag's or an `<svg>` of the page's own. */
import { isNews, listenIn, watchMarked } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { vet } from './source.js';

/** A verdict `vet` gains later is refused by the type checker until it has its own call. */
export const warnSource = (subject: string, verdict: 'cross-origin' | 'scheme'): void => {
  if (verdict === 'scheme') console.warn(diagnostic('icon', subject, 'icon-scheme', __DEV__ && PROSE['icon-scheme']()));
  else if (verdict === 'cross-origin') console.warn(diagnostic('icon', subject, 'icon-cross-origin', __DEV__ && PROSE['icon-cross-origin']()));
  else verdict satisfies never;
};

const SUBJECT = '[data-vera-icon]';
/** Hidden with something around it, or an image with a name. */
const isTold = (svg: Element): boolean =>
  svg.closest('[aria-hidden="true"]') !== null ||
  (svg.getAttribute('role') === 'img' && (!!svg.getAttribute('aria-label')?.trim() || svg.hasAttribute('aria-labelledby') || [...svg.children].some((child) => child.localName === 'title' && !!child.textContent?.trim())));

const look = (icon: Element): void => {
  const use = icon.querySelector('use');
  const href = use?.getAttribute('href') ?? use?.getAttribute('xlink:href');
  const told = isTold(icon);
  if (!isNews(icon, '_$veraIconSaid$', `${told}|${href}`)) return;
  if (icon.localName !== 'svg') {
    console.warn(diagnostic('icon', SUBJECT, 'icon-wrong-element', __DEV__ && PROSE['icon-wrong-element'](icon.localName)));
    return;
  }
  if (!told) console.warn(diagnostic('icon', SUBJECT, 'icon-untold', __DEV__ && PROSE['icon-untold']()));
  const verdict = href ? vet(href, icon.ownerDocument) : 'ok';
  if (verdict !== 'ok') warnSource(`<use href=${quoted(href!)}>`, verdict);
};

/** Looks at the icons of `root` as they come and as they change, once for a root. */
export const watchIcons = (root: Document | ShadowRoot): void => {
  if (listenIn(root, '_$veraIconPlain$', [], () => {})) watchMarked(root, SUBJECT, ['data-vera-icon', 'aria-hidden', 'role', 'aria-label', 'aria-labelledby', 'href'], look);
};
