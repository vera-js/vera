/**
 * **@vera-components/popover: a place and a look for the `popover` you write, with no element of its own.** The platform
 * opens, closes, light-dismisses and stacks it, before any script. Importing it adopts the sheet and listens once on the
 * document for a marked popover opening; `adopt(root)` does the same for a shadow root. Nothing runs per popover at load.
 */
import { adoptOwnSheet, createStandIn } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import type { StandIn } from '@verajs/components-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './sheet.js';

/** A root's key for "listening", and a popover's key for its stand-in: `_$…$` names the minifier leaves alone. */
const LISTENING = '_$veraPopoverOn$';
const STAND_IN = '_$veraPopoverAt$';
/** A root's key for the button whose click is being handled, for an engine whose `beforetoggle` has no `source`. */
const PRESSED = '_$veraPopoverPressed$';

type Holder = Record<string, unknown>;

/** Puts our name on the button or takes it off. The page's own names stay, a style sheet's too, which an inline one would hide. */
const mark = (trigger: HTMLElement, name: string, on: boolean): void => {
  const { style } = trigger;
  const own = style.getPropertyValue('anchor-name') || (on ? getComputedStyle(trigger).getPropertyValue('anchor-name') : '');
  const names = own.split(/\s*,\s*/).filter((each) => each !== '' && each !== 'none' && each !== name);
  if (on) names.push(name);
  if (names.length === 0) style.removeProperty('anchor-name');
  else style.setProperty('anchor-name', names.join(', '));
};

/**
 * The popover's anchor is the button that opened it; its name is what the stand-in, when needed, is compared with. Only that
 * button has it: of two anchors with one name the later in the tree is used.
 */
const anchor = (popup: HTMLElement, trigger: HTMLElement): void => {
  const holder = popup as unknown as Holder;
  let standIn = holder[STAND_IN] as StandIn | undefined;
  if (standIn?.trigger !== trigger) {
    /** An id may hold what a CSS name may not (React's ":r1:"). "_" is written out too, so no two ids share a name. */
    const name = `--vera-popover-${popup.id.replace(/[^a-zA-Z0-9-]/g, (each) => `_${each.charCodeAt(0)}_`)}`;
    if (standIn?.trigger) mark(standIn.trigger, name, false);
    standIn?.release();
    mark(trigger, name, true);
    const use = (which: string): void => popup.style.setProperty('position-anchor', which);
    standIn = createStandIn({ popup, trigger, parent: popup.parentNode as Node, name, use, part: 'point' });
    holder[STAND_IN] = standIn;
  }
  standIn.over();
};

const onEvent = (event: Event): void => {
  const root = event.currentTarget as unknown as Holder;
  const node = event.composedPath()[0] as HTMLElement;
  if (event.type === 'click') {
    root[PRESSED] = node.closest?.('[popovertarget],[commandfor]') ?? undefined;
    setTimeout(() => {
      root[PRESSED] = undefined;
    }, 0);
    return;
  }
  if (!node.hasAttribute?.('data-vera-popover')) return;
  if (event.type === 'toggle') {
    if ((event as ToggleEvent).newState === 'closed') ((node as unknown as Holder)[STAND_IN] as StandIn | undefined)?.closed();
    return;
  }
  if ((event as ToggleEvent).newState !== 'open') return;
  if (__DEV__ && !node.hasAttribute('aria-label') && !node.hasAttribute('aria-labelledby')) {
    warnOnce('popover', `#${node.id}`, 'popover-no-name', __DEV__ && PROSE['popover-no-name'](), node);
  }
  const trigger = ((event as { source?: Element | null }).source ?? root[PRESSED]) as HTMLElement | undefined;
  if (trigger !== undefined && node.id !== '' && trigger.getRootNode() === node.getRootNode()) anchor(node, trigger);
};

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  const holder = root as unknown as Holder;
  if (holder[LISTENING] === true) return;
  holder[LISTENING] = true;
  /** Captured: `beforetoggle` and `toggle` do not bubble, and a click may be stopped on its way up. */
  for (const type of ['click', 'beforetoggle', 'toggle']) root.addEventListener(type, onEvent, true);
};

if (typeof document !== 'undefined') adopt(document);
