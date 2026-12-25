/**
 * **Opening a layer by hover and focus, delegated**: one listener set per root and nothing per trigger. Two packages use it:
 * tooltip (a text bubble) and hover-card (a preview the pointer and Tab can enter). Each owns what a trigger is, what is
 * shown and how it looks; this owns the timing, one open at a time, Escape, and a pair that leaves the document.
 *
 * The state lives on the document under the package's own key, so two copies of one package share it. Its shape is a
 * protocol: a later copy reads an earlier one's, so members are only ever added.
 */
import { composing } from './composing.js';

/** What a document knows of its hovered layers: one is open at a time. */
export type HoverState = {
  /** The open layer and its trigger, or neither. */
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
  /** The document's window: its timers, clock and observer, so a layer in a frame's document is that frame's. */
  win: Window & typeof globalThis;
};

/** One kind of layer that a hover or a focus opens: its times, how it is found, and how it is shown. */
export type HoverLayer = {
  /** The document's key for the state, and a root's key for "listening": `_$…$` names the minifier leaves alone. */
  state: string;
  listening: string;
  /** Milliseconds: before a hover opens (a layer's own `data-delay` wins, over `focusDelay` too), while the next opens at once after a close, and before a leave closes. */
  delay: number;
  warm: number;
  linger: number;
  /** The nearest trigger of an event's node, and the layer it opens. */
  triggerOf: (node: Element) => Element | undefined;
  layerOf: (trigger: Element) => HTMLElement | undefined;
  /** Shows it, the trigger as its source; false where it cannot be shown. */
  show: (layer: HTMLElement, trigger: Element) => boolean;
  /** Hides it and takes off what `show` wrote. */
  hide: (layer: HTMLElement) => void;
  /** Whether something the layer opened holds it open (a list, a dialog, a selection). Absent: never. */
  holds?: (layer: HTMLElement, trigger: Element) => boolean;
  /** Whether focus may go on into the layer, which then closes only when focus leaves both. Absent: focus closes it. */
  enters?: boolean;
  /** Milliseconds a keyboard focus waits. Absent: none. */
  focusDelay?: number;
};

type Holder = Record<string, unknown>;

/** Whether `node` stands in something that the engine closes on Escape: an open dialog or popover, around its shadow roots too. */
const inClosable = (node: Element): boolean => {
  for (let at: Node | null = node; at !== null; at = at.parentNode ?? (at as Partial<ShadowRoot>).host ?? null)
    if (at.nodeType === 1 && (at as Element).matches('dialog[open],:popover-open')) return true;
  return false;
};

/** Returns `listen(root)`, which listens in a document or a shadow root, once. */
export const hoverLayer = (own: HoverLayer): ((root: Document | ShadowRoot) => void) => {
  /** True while Escape hands focus back to the trigger, whose `focusin` runs inside `focus()` and must not open it again. */
  let returning = false;
  const stateOf = (doc: Document): HoverState => ((doc as unknown as Holder)[own.state] ??= { warm: 0, win: (doc.defaultView ?? globalThis) as Window & typeof globalThis }) as HoverState;

  const close = (state: HoverState): void => {
    const { tip } = state;
    state.win.clearTimeout(state.timer);
    state.gone?.disconnect();
    state.tip = state.trigger = state.gone = state.timer = undefined;
    if (tip === undefined) return;
    state.warm = state.win.performance.now() + own.warm;
    own.hide(tip);
  };

  const open = (state: HoverState, trigger: Element, isAgain = false): void => {
    const tip = own.layerOf(trigger);
    if (tip === undefined || !trigger.isConnected || typeof tip.showPopover !== 'function') return;
    if (state.tip === tip && state.trigger === trigger) return;
    close(state);
    /**
     * Chromium throws where a popover is shown while another one closes, and one that closes gives the focus back inside that: the focus opens this
     * one a task later, if it is still there. Not a microtask later: for Escape that is inside the close too. Thrown again, it is the page's to hear.
     */
    try {
      if (!own.show(tip, trigger)) return;
    } catch (error) {
      own.hide(tip);
      if (isAgain) throw error;
      state.timer = state.win.setTimeout(() => {
        if (state.over === trigger || trigger.matches(':focus-visible')) open(state, trigger, true);
      }, 0) as unknown as number;
      return;
    }
    state.tip = tip;
    state.trigger = trigger;
    state.gone = new state.win.MutationObserver(() => {
      if (!trigger.isConnected || !tip.isConnected) close(state);
    });
    state.gone.observe(trigger.getRootNode(), { childList: true, subtree: true });
  };

  /** Closes after the linger, or looks again after it while something the layer opened is still there. */
  const leave = (state: HoverState): void => {
    state.timer = state.win.setTimeout(() => {
      if (state.tip !== undefined && state.trigger !== undefined && own.holds?.(state.tip, state.trigger) === true) leave(state);
      else close(state);
    }, own.linger) as unknown as number;
  };

  const waitOf = (trigger: Element, usual: number): number => {
    const given = parseFloat(own.layerOf(trigger)?.getAttribute('data-delay') ?? '');
    return given >= 0 ? given : usual;
  };

  /** The pointer is now on `trigger` (none: on nothing of ours, or out of the window). */
  const point = (state: HoverState, trigger: Element | undefined): void => {
    /** Back on the open one, from the layer or before the linger ran out. */
    if (trigger !== undefined && trigger === state.trigger) {
      state.win.clearTimeout(state.timer);
      state.over = trigger;
      return;
    }
    if (trigger === state.over) return;
    state.over = trigger;
    state.win.clearTimeout(state.timer);
    if (trigger !== undefined) {
      const warm = state.tip !== undefined || state.win.performance.now() < state.warm;
      if (warm) open(state, trigger);
      else state.timer = state.win.setTimeout(open, waitOf(trigger, own.delay), state, trigger) as unknown as number;
    } else if (state.tip !== undefined && !state.trigger?.matches(':focus-visible') && !(own.enters === true && state.tip.matches(':focus-within'))) leave(state);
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
        if ((event as PointerEvent).pointerType !== 'touch') point(state, state.tip?.contains(node) ? state.trigger : own.triggerOf(node));
        break;
      case 'pointerdown': {
        /** A press is the trigger's own business: what it opens is not covered, and nothing opens until the pointer has left. */
        const trigger = own.triggerOf(node);
        if (trigger === undefined || state.tip?.contains(node)) break;
        if (trigger === state.trigger) close(state);
        else if (state.tip === undefined) state.win.clearTimeout(state.timer);
        break;
      }
      case 'pointerleave':
        /** Left the window. Any other leave is followed by the `pointerover` that says where to, so `pointerout` is not heard. */
        point(state, undefined);
        break;
      case 'focusin': {
        const trigger = own.triggerOf(node);
        if (!returning && trigger?.matches(':focus-visible')) {
          if (own.focusDelay === undefined) open(state, trigger);
          else {
            /** The open one is another trigger's, held by the pointer: its own close would be lost with the timer. */
            if (trigger !== state.trigger && state.tip?.contains(node) !== true) close(state);
            state.win.clearTimeout(state.timer);
            state.timer = state.win.setTimeout(open, waitOf(trigger, own.focusDelay), state, trigger) as unknown as number;
          }
        }
        break;
      }
      case 'focusout': {
        const { tip, trigger } = state;
        const next = (event as FocusEvent).relatedTarget as Element | null;
        if (own.enters === true) {
          if (tip === undefined) state.win.clearTimeout(state.timer);
          else if (trigger !== state.over && (tip.contains(node) || trigger?.contains(node)) && !(next !== null && (tip.contains(next) || trigger?.contains(next)))) leave(state);
        } else if (trigger !== undefined && trigger !== state.over && trigger.contains(node)) close(state);
        break;
      }
      default:
        /**
         * Escape closes it, always. The key is taken where it was pressed for the layer (the focus is in it, or opened it), and where it would close
         * what the trigger stands in too: a dialog's close is this key's default action. A layer that only the pointer opened over the page leaves it
         * to the page: the mouse may just rest there.
         */
        if ((event as KeyboardEvent).key === 'Escape' && !composing(event as KeyboardEvent) && state.tip !== undefined) {
          const { tip, trigger, over } = state;
          const inside = tip.matches(':focus-within');
          if (inside || trigger !== over || (trigger !== undefined && inClosable(trigger))) event.preventDefault();
          close(state);
          if (inside) {
            returning = true;
            (trigger as HTMLElement | undefined)?.focus({ preventScroll: true });
            returning = false;
          }
        }
    }
  };

  return (root) => {
    const holder = root as unknown as Holder;
    if (holder[own.listening] === true) return;
    holder[own.listening] = true;
    for (const type of ['pointerover', 'pointerdown', 'focusin', 'focusout', 'keydown']) root.addEventListener(type, onEvent);
    if (root.nodeType === 9) (root as Document).documentElement.addEventListener('pointerleave', onEvent);
  };
};
