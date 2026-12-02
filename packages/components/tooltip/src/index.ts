/**
 * **@vera-components/tooltip: a tooltip on the markup you write, with no element of its own and nothing per trigger.**
 * A trigger is any element whose `aria-labelledby` or `aria-describedby` names a `[data-vera-tooltip]`, found when the
 * pointer or the focus reaches it, so the ARIA is the link and a server-rendered page needs no script before its first
 * hover. Importing it installs one listener set on the document; `adopt(root)` does the same for a shadow root, because
 * a move between two elements of one shadow tree never reaches the document.
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './sheet.js';

/** Hover waits this long; after a tooltip closes, the next opens at once for WARM ms; a leave closes after LINGER ms. */
const DELAY = 500;
const WARM = 300;
const LINGER = 100;

/** The document's key for the state, and a root's key for "listening": `_$…$` names the minifier leaves alone. */
const STATE = '_$veraTooltip$';
const LISTENING = '_$veraTooltipOn$';

/**
 * What the document holds, shared by every copy of this package on the page (so one tooltip is open at a time). Its
 * shape is a protocol: a later copy reads an earlier one's, so members are only ever added.
 */
type State = {
  /** The open tooltip and its trigger, or neither. */
  tip?: HTMLElement | undefined;
  trigger?: Element | undefined;
  /** The trigger under the pointer, open or not: moving inside it starts nothing (an Escape there stays closed). */
  over?: Element | undefined;
  /** The one pending open or close. */
  timer?: number | undefined;
  /** `performance.now()` until which the next hover opens at once. */
  warm: number;
  /** Watches for the open pair leaving the document; connected only while one is open. */
  gone?: MutationObserver | undefined;
};

type Holder = Record<string, unknown>;

const stateOf = (doc: Document): State => ((doc as unknown as Holder)[STATE] ??= { warm: 0 }) as State;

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

const close = (state: State): void => {
  const { tip } = state;
  clearTimeout(state.timer);
  state.gone?.disconnect();
  state.tip = state.trigger = state.gone = state.timer = undefined;
  if (tip === undefined) return;
  state.warm = performance.now() + WARM;
  tip.removeAttribute('aria-hidden');
  if (tip.isConnected && tip.matches(':popover-open')) tip.hidePopover();
};

const open = (state: State, trigger: Element): void => {
  const tip = tipOf(trigger);
  if (tip === undefined || !trigger.isConnected || typeof tip.showPopover !== 'function') return;
  if (state.tip === tip && state.trigger === trigger) return;
  close(state);
  if (!tip.hasAttribute('popover')) {
    if (__DEV__) warnOnce('tooltip', `#${tip.id}`, 'tooltip-no-popover', __DEV__ && PROSE['tooltip-no-popover'](), tip);
    tip.popover = 'manual';
  }
  if (__DEV__ && tip.querySelector('a[href],button,input,select,textarea,[tabindex]') !== null) {
    warnOnce('tooltip', `#${tip.id}`, 'tooltip-not-text', __DEV__ && PROSE['tooltip-not-text'](), tip);
  }
  /** A name is read from the control already, so its bubble leaves the tree; a description is a `tooltip` in it. */
  const names = (trigger.getAttribute('aria-labelledby') ?? '').split(/\s+/).includes(tip.id);
  if (names) tip.setAttribute('aria-hidden', 'true');
  else tip.setAttribute('role', 'tooltip');
  tip.showPopover({ source: trigger as HTMLElement });
  state.tip = tip;
  state.trigger = trigger;
  state.gone = new MutationObserver(() => {
    if (!trigger.isConnected || !tip.isConnected) close(state);
  });
  state.gone.observe(trigger.getRootNode(), { childList: true, subtree: true });
};

/** The pointer is now on `trigger` (none: on nothing of ours, or out of the window). */
const point = (state: State, trigger: Element | undefined): void => {
  /** Back on the open one, from the bubble or before the linger ran out. */
  if (trigger !== undefined && trigger === state.trigger) {
    clearTimeout(state.timer);
    state.over = trigger;
    return;
  }
  if (trigger === state.over) return;
  state.over = trigger;
  clearTimeout(state.timer);
  if (trigger !== undefined) {
    const warm = state.tip !== undefined || performance.now() < state.warm;
    if (warm) open(state, trigger);
    else state.timer = setTimeout(open, DELAY, state, trigger) as unknown as number;
  } else if (state.tip !== undefined && !state.trigger?.matches(':focus-visible')) {
    state.timer = setTimeout(close, LINGER, state) as unknown as number;
  }
};

/**
 * Every listener. The node is the path's first, not `target`: an event from an adopted shadow root is heard by the root
 * and then by the document, and both must read the same node, so the second hearing changes nothing.
 */
const onEvent = (event: Event): void => {
  const node = event.composedPath()[0] as Element;
  const state = stateOf((node.ownerDocument ?? node) as Document);
  switch (event.type) {
    case 'pointerover':
      if ((event as PointerEvent).pointerType !== 'touch') point(state, state.tip?.contains(node) ? state.trigger : triggerOf(node));
      break;
    case 'pointerleave':
      /** Left the window. Any other leave is followed by the `pointerover` that says where to, so `pointerout` is not heard. */
      point(state, undefined);
      break;
    case 'focusin': {
      const trigger = triggerOf(node);
      if (trigger?.matches(':focus-visible')) open(state, trigger);
      break;
    }
    case 'focusout':
      if (state.trigger !== undefined && state.trigger !== state.over && state.trigger.contains(node)) close(state);
      break;
    default:
      /** `preventDefault` keeps a modal dialog around the trigger open: its close is this key's default action. */
      if ((event as KeyboardEvent).key === 'Escape' && state.tip !== undefined) {
        event.preventDefault();
        close(state);
      }
  }
};

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  const holder = root as unknown as Holder;
  if (holder[LISTENING] === true) return;
  holder[LISTENING] = true;
  for (const type of ['pointerover', 'focusin', 'focusout', 'keydown']) root.addEventListener(type, onEvent);
  if (root.nodeType === 9) (root as Document).documentElement.addEventListener('pointerleave', onEvent);
};

if (typeof document !== 'undefined') adopt(document);
