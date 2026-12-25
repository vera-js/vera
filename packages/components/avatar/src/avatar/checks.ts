/** **Development: what an avatar lacks**, the tag or an element of the page's own, whose name is under `name`. Each code is named literally at its call. */
import { isNews, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { pictureOf, PLAIN } from './picture.js';

/** An element hides itself and everything in it from assistive technology. */
const silent = (element: Element): boolean => element.closest('[aria-hidden="true"]') !== null;
const nameless = (element: Element): boolean => !['alt', 'aria-label', 'aria-labelledby'].some((name) => element.hasAttribute(name));

export const warn = (subject: string, host: Element, name: string | null, attribute: string): void => {
  if (silent(host)) return;
  const img = pictureOf(host);
  const status = host.querySelector(':scope > [data-vera-part="status"]');
  const lacks = [img === null && !name?.trim(), img !== null && nameless(img) && !silent(img), status !== null && !status.textContent?.trim() && !status.hasAttribute('aria-label') && !silent(status)];
  if (!isNews(host, '_$veraAvatarSaid$', lacks.join())) return;
  if (lacks[0]) console.warn(diagnostic('avatar', subject, 'avatar-no-name', __DEV__ && PROSE['avatar-no-name'](attribute)));
  if (lacks[1]) console.warn(diagnostic('avatar', subject, 'avatar-no-alt', __DEV__ && PROSE['avatar-no-alt']()));
  if (lacks[2]) console.warn(diagnostic('avatar', subject, 'avatar-status-silent', __DEV__ && PROSE['avatar-status-silent']()));
};

/** The page's own avatars in `root`, as they come and change, and a mark on the picture itself, which nothing can be drawn over. */
export const watchAvatars = (root: Document | ShadowRoot): void =>
  watchMarked(root, '[data-vera-avatar]', ['data-vera-avatar', 'data-vera-name', 'alt', 'aria-hidden', 'aria-label', 'aria-labelledby'], (element) => {
    if (element.closest('vera-avatar') !== null) return;
    if (element.matches(PLAIN)) warn('[data-vera-avatar]', element, element.getAttribute('data-vera-name'), 'data-vera-name');
    else if (element.closest(`${PLAIN},[data-vera-avatar-host]`) === null && isNews(element, '_$veraAvatarSaid$', 'img'))
      console.warn(diagnostic('avatar', '[data-vera-avatar]', 'avatar-wrong-element', __DEV__ && PROSE['avatar-wrong-element']()));
  });
