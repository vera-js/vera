/** **Development: what is wrong with a menu of the page's own, its button or its target.** Each code is named literally at its call. */
import { isNews, watchMarked } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { CONTEXT, contextBy, menuBy } from './mark.js';

const look = (element: Element): void => {
  const id = element.getAttribute(CONTEXT);
  const wrong = [
    /** A `<vera-menu>`'s host has the mark too, under any tag. */
    element.matches('[data-vera-menu]:not([popover])') && !element.localName.includes('-'),
    menuBy(element) !== null && element.getAttribute('aria-haspopup') !== 'menu',
    !!id && id !== 'false' && contextBy(element) === null,
  ];
  if (!wrong.includes(true) || !isNews(element, '_$veraMenuSaid$', `${wrong.join()} ${id}`)) return;
  if (wrong[0]) console.warn(diagnostic('menu', '[data-vera-menu]', 'menu-no-popover', __DEV__ && PROSE['menu-no-popover']()));
  if (wrong[1]) console.warn(diagnostic('menu', '[popovertarget]', 'menu-no-haspopup', __DEV__ && PROSE['menu-no-haspopup']()));
  if (wrong[2]) console.warn(diagnostic('menu', `[${CONTEXT}]`, 'menu-context-nothing', __DEV__ && PROSE['menu-context-nothing'](quoted(id!))));
};

export const watchMenus = (root: Document | ShadowRoot): void =>
  watchMarked(root, `[data-vera-menu],[popovertarget],[${CONTEXT}]`, ['data-vera-menu', 'popover', 'popovertarget', 'aria-haspopup', 'id', CONTEXT], look);
