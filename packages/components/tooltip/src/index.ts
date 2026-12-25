/**
 * **@vera-components/tooltip: a tooltip on the markup you write, with no element of its own and nothing per trigger.**
 * A trigger is any element whose `aria-labelledby` or `aria-describedby` names a `[data-vera-tooltip]`, found when the
 * pointer or the focus reaches it, so the ARIA is the link and a server-rendered page needs no script before its first
 * hover. Importing it installs one listener set on the document; `adopt(root)` does the same for a shadow root, because
 * a move between two elements of one shadow tree never reaches the document.
 */
import { adoptOwnSheet, hoverLayer, markPlaced } from '@verajs/components-utils';
import { sayRenamed, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './sheet.js';

/** The tooltip a trigger's reference lists name, its name before its description; ids resolve in the trigger's own root. */
const tipOf = (trigger: Element): HTMLElement | undefined => {
  const root = trigger.getRootNode() as Document | ShadowRoot;
  for (const name of ['aria-labelledby', 'aria-describedby']) {
    for (const id of (trigger.getAttribute(name) ?? '').split(/\s+/)) {
      const named = id === '' ? null : root.getElementById?.(id);
      if (named?.hasAttribute('data-vera-tooltip')) return named;
    }
  }
  return undefined;
};

/** The nearest referencing element, taken once: one whose ids name no tooltip ends the search (a dialog that has a name). */
const triggerOf = (node: Element): Element | undefined => {
  const owner = node.closest?.('[aria-labelledby],[aria-describedby]');
  return owner != null && tipOf(owner) !== undefined ? owner : undefined;
};

/** On a tip whose `aria-hidden`, or `role`, is ours: `_$…$` names the minifier leaves alone. */
const HID = '_$veraTooltipHid$';
const ROLED = '_$veraTooltipRole$';
interface Tip extends HTMLElement { [HID]?: boolean; [ROLED]?: boolean }

const show = (tip: Tip, trigger: Element): boolean => {
  if (!tip.hasAttribute('popover')) {
    if (__DEV__) warnOnce('tooltip', `#${tip.id}`, 'tooltip-no-popover', __DEV__ && PROSE['tooltip-no-popover'](), tip);
    tip.popover = 'manual';
  }
  if (__DEV__ && tip.querySelector('a[href],button,input,select,textarea,[tabindex]') !== null) {
    warnOnce('tooltip', `#${tip.id}`, 'tooltip-not-text', __DEV__ && PROSE['tooltip-not-text'](), tip);
  }
  /** A name is read from the control already, so its bubble leaves the tree; a description is a `tooltip` in it. */
  const names = (trigger.getAttribute('aria-labelledby') ?? '').split(/\s+/).includes(tip.id);
  if (names) {
    tip[HID] = !tip.hasAttribute('aria-hidden');
    if (tip[HID]) tip.setAttribute('aria-hidden', 'true');
  } else if (!tip.hasAttribute('role')) {
    tip.setAttribute('role', 'tooltip');
    tip[ROLED] = true;
  }
  markPlaced(tip);
  tip.showPopover({ source: trigger as HTMLElement });
  return true;
};

const hide = (tip: Tip): void => {
  if (tip[HID] && tip.getAttribute('aria-hidden') === 'true') tip.removeAttribute('aria-hidden');
  tip[HID] = false;
  /** Given back as aria-hidden is: a role the page wrote meanwhile is the page's. */
  if (tip[ROLED] && tip.getAttribute('role') === 'tooltip') tip.removeAttribute('role');
  tip[ROLED] = false;
  if (tip.isConnected && tip.matches(':popover-open')) tip.hidePopover();
};

/** Hover waits `delay` ms; after a tooltip closes, the next opens at once for `warm` ms; a leave closes after `linger` ms. */
const listen = hoverLayer({
  state: '_$veraTooltip$',
  listening: '_$veraTooltipOn$',
  delay: 500,
  warm: 300,
  linger: 100,
  triggerOf,
  layerOf: tipOf,
  show,
  hide,
});

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'tooltip', [['[data-vera-tooltip]', 'data-placement'], ['[data-vera-tooltip]', 'data-delay']]);
  listen(root);
};

if (typeof document !== 'undefined') adopt(document);
