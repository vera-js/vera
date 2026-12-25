/**
 * **<vera-toast>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The region for a page's toasts: **each element child is a toast**, whoever put it there (the server's markup, a
 * framework, or `toast()`), so there is one mechanism. The region is a `popover="manual"`, shown while it has a toast to
 * show, so it escapes clipping without leaving its place in the DOM and is no landmark while empty. It is not a live
 * region: each message is said once, through `@verajs/hooks/announce`.
 *
 * Only a node `toast()` made is ever removed. Anyone else's is hidden and `toastclose` fires, so a framework removes its
 * own node and never finds it gone; a node it reuses for a new message (changed text) shows again.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, afterMotion, borrow, composing, markEntering, messageOf } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { admitted, axisOf, durationOf, LEAST_MS, parseDuration, parseMax, paused, swiped } from './toast/decide.js';
import { asksOf, behindModal, firstControl, isToast, REGION } from './toast/dom.js';
import { CLOSE, MADE, STATE } from './toast/protocol.js';
import type { ToastRegion } from './toast/protocol.js';
import { IMPORTANT, RULES, SHEET } from './toast/sheet.js';
import type { ToastCloseDetail, ToastCloseReason } from './types.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-toast',
  attributes: ['label', 'max'],
  /** Nothing is rendered: every child is a toast, the author's or `toast()`'s, and never slot content. */
  foreignNodes: 'preserve',
  ownsChildren: true,
} as const;

/** What `define` hands the setup: the element, with its declared attributes as props. */
interface ToastHost extends ToastRegion {
  label: string | null;
  max: string | null;
}

/** One toast, as the region knows it. Its state is also its attribute, which the sheet reads. */
type Entry = {
  state: 'waiting' | 'shown' | 'leaving' | 'closed';
  text: string;
  asks: boolean;
  /** How long it stays, `Infinity` until closed. */
  ms: number;
  timer: number;
  /** Shown while the tab was hidden, so nobody heard it: said on the return. */
  unsaid: boolean;
};

/** A touch or pen drag under way. `on` once it is a swipe and not the page's scroll. */
type Swipe = { id: number; toast: HTMLElement; x: number; y: number; at: number; on: boolean };

const HOTKEY = 'F8';

/** The key that brings focus to the region while a toast is up, or null where the author turned it off. */
const hotkeyOf = (host: Element): string | null => {
  const key = host.getAttribute('hotkey') ?? HOTKEY;
  return key === 'none' || key === '' ? null : key;
};

const setState = (toast: Element, entry: Entry, state: Entry['state']): void => {
  entry.state = state;
  toast.setAttribute(STATE, state);
};

export const setup = (host: ToastHost) => {
  if (isServer()) return undefined;
  host.setAttribute(REGION, '');
  const doc = host.ownerDocument;
  const entries = new Map<Element, Entry>();
  let open = false;
  let hovered = false;
  /** Where focus was before it entered the region, to give back when the last focused toast closes. */
  let from: HTMLElement | null = null;

  const active = (): Element | null => (host.getRootNode() as Document | ShadowRoot).activeElement ?? null;
  const attention = () => ({
    hovered,
    focused: host.contains(active()),
    hidden: doc.visibilityState === 'hidden',
    behindModal: behindModal(host),
  });

  const stop = (entry: Entry): void => {
    doc.defaultView?.clearTimeout(entry.timer);
    entry.timer = 0;
  };
  /** Gives a shown toast its whole time, or none while its time may not run: what ends the pause starts it again. */
  const start = (toast: Element, entry: Entry): void => {
    stop(entry);
    const win = doc.defaultView;
    if (win === null || !host.isConnected || entry.state !== 'shown' || entry.ms === Infinity || paused(attention(), entry.asks)) return;
    entry.timer = win.setTimeout(() => {
      entry.timer = 0;
      if (!paused(attention(), entry.asks)) close(toast, 'timeout');
    }, entry.ms);
  };
  const restart = (): void => {
    for (const [toast, entry] of entries) start(toast, entry);
  };

  const say = (toast: Element, entry: Entry): void => {
    entry.unsaid = doc.visibilityState === 'hidden';
    if (entry.unsaid || entry.text === '') return;
    const key = hotkeyOf(host);
    const hint = entry.asks && key !== null ? ` ${host.getAttribute('action-hint') ?? `Press ${key} for actions`}` : '';
    announce(host, entry.text + hint, { politeness: toast.getAttribute('data-politeness') === 'assertive' ? 'assertive' : 'polite' });
  };

  /**
   * In the top layer while any toast shows. `again` takes it out and puts it back, so it paints above a modal opened
   * after it; a toast already up does not enter again (`data-vera-entering` is gone).
   */
  const layer = (again = false): void => {
    /** jsdom (25) has no popovers: an app's own tests must still mount the element. */
    if (typeof host.showPopover !== 'function') return;
    let any = false;
    for (const entry of entries.values()) if (entry.state === 'shown' || entry.state === 'leaving') any = true;
    if (open && (!any || again)) {
      host.hidePopover();
      open = false;
      hovered = false;
    }
    if (any && !open) {
      host.showPopover();
      open = true;
    }
  };

  /**
   * Shows what may show, in order. A newly shown toast is marked as entering before it has a box. A toast can finish
   * leaving after the region itself has left the page, where no popover can be shown: the reconnect admits again.
   */
  const admit = (max: string | null = host.getAttribute('max')): void => {
    if (!host.isConnected) return;
    const live = [...entries].filter(([, entry]) => entry.state === 'shown' || entry.state === 'waiting');
    const may = admitted(
      live.map(([, entry]) => entry.ms !== Infinity),
      parseMax(max),
    );
    const fresh = live.filter(([, entry], at) => entry.state === 'waiting' && may[at]);
    for (const [toast, entry] of fresh) {
      markEntering(toast, 'data-vera-entering');
      setState(toast, entry, 'shown');
    }
    layer();
    for (const [toast, entry] of fresh) {
      say(toast, entry);
      start(toast, entry);
    }
  };

  /** Focus leaves a closing toast for the next one's first control, else for where it came from. */
  const handOn = (toast: Element): void => {
    const focused = active();
    if (focused === null || !toast.contains(focused)) return;
    for (const [other, entry] of entries) {
      const control = other !== toast && entry.state === 'shown' ? firstControl(other) : null;
      if (control !== null) return control.focus({ preventScroll: true });
    }
    if (from?.isConnected) from.focus({ preventScroll: true });
    else (focused as HTMLElement).blur();
  };

  const close = (toast: Element, reason: ToastCloseReason): void => {
    const entry = entries.get(toast);
    if (entry === undefined || entry.state === 'leaving' || entry.state === 'closed') return;
    const detail: ToastCloseDetail = { reason };
    const win = (toast.ownerDocument.defaultView ?? globalThis) as Window & typeof globalThis;
    if (!toast.dispatchEvent(new win.CustomEvent('beforetoastclose', { detail, bubbles: true, cancelable: true }))) return start(toast, entry);
    stop(entry);
    handOn(toast);
    toast.removeAttribute('data-vera-entering');
    /**
     * A close that does not move reads nothing more: `data-vera-motion="none"` on the toast or around it is found without
     * a style read, and reduced motion or the look off costs one (the sheet's `--_vera-toast-moves`). It still passes
     * through leaving to closed, in this task: writes bring no styles up to date, and asking for its animations would
     * (Chromium, an alert with the motion off: +0.12 ms a close over the alert before its motion).
     */
    const moves = toast.closest('[data-vera-motion="none"]') === null && win.getComputedStyle(toast).getPropertyValue('--_vera-toast-moves') !== '';
    /**
     * The height it gives back as it leaves, read once: the sheet collapses it from there (a height of auto does not
     * animate). Only a close that moves reads a layout (Chromium: ~0.3 ms a close where nothing moves).
     */
    if (moves) (toast as HTMLElement).style.setProperty('--_vera-toast-height', `${(toast as HTMLElement).offsetHeight}px`);
    setState(toast, entry, 'leaving');
    const done = (): void => {
      /** Its text changed while it was leaving, so it is showing again; or the page removed it. */
      if (entry.state !== 'leaving') return;
      setState(toast, entry, 'closed');
      (toast as HTMLElement).style.removeProperty('translate');
      (toast as HTMLElement).style.removeProperty('--_vera-toast-height');
      toast.dispatchEvent(new win.CustomEvent('toastclose', { detail, bubbles: true }));
      if (toast.hasAttribute(MADE)) {
        entries.delete(toast);
        toast.remove();
      }
      admit();
    };
    if (moves) afterMotion(toast, done);
    else done();
  };
  host[CLOSE] = close;

  /**
   * **The children, read again**: a new one joins the queue, a removed one leaves it, and one whose text changed is a new
   * message: said and timed again, and shown again if it had closed.
   */
  const read = (): void => {
    for (const [toast, entry] of entries)
      if (toast.parentNode !== host) {
        stop(entry);
        entries.delete(toast);
      }
    const usual = parseDuration(host.getAttribute('duration'));
    for (const toast of host.children) {
      if (!isToast(toast)) continue;
      const text = messageOf(toast);
      const asks = asksOf(toast);
      const ms = durationOf(parseDuration(toast.getAttribute('data-duration')), usual, asks, text.length);
      const entry = entries.get(toast);
      if (entry === undefined) {
        const made: Entry = { state: 'waiting', text, asks, ms, timer: 0, unsaid: false };
        entries.set(toast, made);
        setState(toast, made, 'waiting');
        if (__DEV__ && ms < LEAST_MS)
          console.warn(diagnostic('toast', `<${host.localName}>`, 'toast-short', __DEV__ && PROSE['toast-short'](String(ms))));
        continue;
      }
      const news = entry.text !== text;
      if (!news && entry.asks === asks && entry.ms === ms) continue;
      entry.text = text;
      entry.asks = asks;
      entry.ms = ms;
      if (entry.state === 'shown') {
        if (news) say(toast, entry);
        start(toast, entry);
      } else if (news && text !== '') setState(toast, entry, 'waiting');
    }
    admit();
  };

  /** The toast an event came from: the region's child holding its target. */
  const toastOf = (event: Event): HTMLElement | null => {
    let node = event.target as Element | null;
    while (node !== null && node.parentElement !== host) node = node.parentElement;
    return node !== null && entries.has(node) ? (node as HTMLElement) : null;
  };

  const onClick = (event: MouseEvent): void => {
    const toast = toastOf(event);
    const part = (event.target as Element).closest('[data-vera-part="close"],[data-vera-part="action"]');
    if (toast !== null && part !== null && toast.contains(part) && !event.defaultPrevented)
      close(toast, part.getAttribute('data-vera-part') as 'close' | 'action');
  };
  const onEnter = (event: PointerEvent): void => {
    /** A touch leaves its hover behind after the tap, which would stop the time for good. */
    if (event.pointerType === 'touch') return;
    hovered = true;
    restart();
  };
  const onLeave = (): void => {
    hovered = false;
    restart();
  };
  const onFocusIn = (event: FocusEvent): void => {
    const before = event.relatedTarget as HTMLElement | null;
    if (before === null || !host.contains(before)) from = before;
    restart();
  };
  /** A task later: at `focusout`, and at a dialog's `close`, focus and the modal are still where they were. */
  const later = (): void => void doc.defaultView?.setTimeout(restart, 0);
  const onEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented || composing(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const toast = toastOf(event);
    if (toast !== null) close(toast, 'escape');
    else if (from?.isConnected) from.focus({ preventScroll: true });
  };
  const onHotkey = (event: KeyboardEvent): void => {
    if (!open || event.defaultPrevented || event.key !== hotkeyOf(host) || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    let control: HTMLElement | null = null;
    for (const [toast, entry] of entries) if (entry.state === 'shown') control = firstControl(toast) ?? control;
    (control ?? host).focus({ preventScroll: true });
    /** Behind a modal nothing here can take focus, and the key is left to the page. */
    if (host.contains(active())) event.preventDefault();
  };
  const onVisibility = (): void => {
    if (doc.visibilityState === 'visible') for (const [toast, entry] of entries) if (entry.unsaid && entry.state === 'shown') say(toast, entry);
    restart();
  };
  /**
   * A modal opened over the toasts covers them, so they go back on top as it opens; a toast shown later is above it
   * already. `toggle` does not bubble, so it is captured.
   */
  const onToggle = (event: Event): void => {
    if (open && (event as ToggleEvent).newState === 'open' && (event.target as Element).localName === 'dialog' && behindModal(host)) layer(true);
  };

  let swipe: Swipe | null = null;
  const onDown = (event: PointerEvent): void => {
    /** A mouse drag selects the text. */
    const toast = event.pointerType !== 'mouse' && event.isPrimary ? toastOf(event) : null;
    if (toast !== null) swipe = { id: event.pointerId, toast, x: event.clientX, y: event.clientY, at: event.timeStamp, on: false };
  };
  const onMove = (event: PointerEvent): void => {
    if (swipe === null || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x;
    if (!swipe.on) {
      const axis = axisOf(dx, event.clientY - swipe.y);
      if (axis === 'block') swipe = null;
      if (axis !== 'inline' || swipe === null) return;
      swipe.on = true;
      swipe.toast.setPointerCapture(swipe.id);
    }
    swipe.toast.style.translate = `${dx}px 0`;
  };
  const onUp = (event: PointerEvent): void => {
    if (swipe === null || event.pointerId !== swipe.id) return;
    const { toast, x, at, on } = swipe;
    swipe = null;
    if (!on) return;
    if (event.type === 'pointerup' && swiped(event.clientX - x, event.timeStamp - at)) close(toast, 'swipe');
    if (entries.get(toast)?.state === 'shown') toast.style.removeProperty('translate');
  };

  effect(
    () => {
      const { label } = host;
      const name = borrow();
      /** A `label` goes over the author's own name; our word stands only where there is none. */
      if (label !== null || !(host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby'))) name.write(host, 'aria-label', label ?? 'Notifications');
      return () => name.giveBack();
    },
    { timing: 'layout' },
  );

  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES, IMPORTANT);
      const win = doc.defaultView;
      if (win === null) return undefined;
      const own = borrow();
      own.write(host, 'popover', 'manual');
      if (!host.hasAttribute('role')) own.write(host, 'role', 'region');
      if (!host.hasAttribute('tabindex')) own.write(host, 'tabindex', '-1');
      const key = hotkeyOf(host);
      if (key !== null) own.write(host, 'aria-keyshortcuts', key);

      const off = new win.AbortController();
      const { signal } = off;
      host.addEventListener('click', onClick, { signal });
      host.addEventListener('pointerenter', onEnter, { signal });
      host.addEventListener('pointerleave', onLeave, { signal });
      host.addEventListener('focusin', onFocusIn, { signal });
      host.addEventListener('focusout', later, { signal });
      host.addEventListener('keydown', onEscape, { signal });
      host.addEventListener('pointerdown', onDown, { signal });
      host.addEventListener('pointermove', onMove, { signal });
      host.addEventListener('pointerup', onUp, { signal });
      host.addEventListener('pointercancel', onUp, { signal });
      doc.addEventListener('keydown', onHotkey, { signal });
      doc.addEventListener('visibilitychange', onVisibility, { signal });
      doc.addEventListener('toggle', onToggle, { signal, capture: true });
      doc.addEventListener('close', later, { signal, capture: true });
      const observer = new win.MutationObserver(read);
      observer.observe(host, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-duration'] });
      read();
      /** Connected again, the toasts it already had are put back in the top layer by `read` and timed here. */
      restart();
      return () => {
        observer.disconnect();
        off.abort();
        for (const entry of entries.values()) stop(entry);
        own.giveBack();
        /** The platform closes a removed popover. */
        open = false;
        hovered = false;
      };
    },
    { timing: 'layout' },
  );

  /** A changed `max` lets the waiting ones in. */
  effect(() => {
    admit(host.max);
  });
  return undefined;
};
