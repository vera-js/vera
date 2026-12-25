/**
 * **@vera-components/hover-card: a preview of where a link goes, on the markup you write, with no element of its own and
 * nothing per link.** A link's `data-vera-hover-card` is the id of the card, found when the pointer or the focus reaches
 * the link. Importing it installs one listener set on the document; `adopt(root)` does the same for a shadow root.
 */
import { adoptOwnSheet, hoverLayer, markPlaced } from '@verajs/components-utils';
import { sayRenamed, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { holds } from './holds.js';
import { LOOK, SHEET } from './sheet.js';

/** The link's card; the id resolves in the link's own root. */
const cardOf = (link: Element): HTMLElement | undefined =>
  (link.getRootNode() as Document | ShadowRoot).getElementById?.(link.getAttribute('data-vera-hover-card') ?? '') ?? undefined;

/** The nearest element that names a card. The card's own mark has no value, so it is never its own trigger. */
const linkOf = (node: Element): Element | undefined => {
  const link = node.closest?.('[data-vera-hover-card]:not([data-vera-hover-card=""])');
  return link != null && cardOf(link) !== undefined ? link : undefined;
};

const show = (card: HTMLElement, link: Element): boolean => {
  if (__DEV__ && !link.matches('a[href]')) warnOnce('hover-card', `#${card.id}`, 'hover-card-not-link', __DEV__ && PROSE['hover-card-not-link'](), link);
  if (!card.hasAttribute('popover')) {
    if (__DEV__) warnOnce('hover-card', `#${card.id}`, 'hover-card-no-popover', __DEV__ && PROSE['hover-card-no-popover'](), card);
    card.popover = 'manual';
  }
  markPlaced(card);
  card.showPopover({ source: link as HTMLElement });
  return true;
};

const hide = (card: HTMLElement): void => {
  if (card.isConnected && card.matches(':popover-open')) card.hidePopover();
};

const listen = hoverLayer({
  state: '_$veraHoverCard$',
  listening: '_$veraHoverCardOn$',
  delay: 600,
  focusDelay: 600,
  warm: 300,
  linger: 300,
  triggerOf: linkOf,
  layerOf: cardOf,
  show,
  hide,
  holds,
  enters: true,
});

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'hover-card', [['[data-vera-hover-card=""]', 'data-placement'], ['[data-vera-hover-card=""]', 'data-delay']]);
  listen(root);
};

if (typeof document !== 'undefined') adopt(document);
