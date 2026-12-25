/**
 * **<vera-toolbar>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A toolbar over the author's own controls, wired in place (the APG toolbar pattern). The host is the toolbar: its
 * buttons, links, fields and selects, at any depth, are its items, in document order. Served as written it is a row of
 * working controls, each its own tab stop. After the script: `role="toolbar"` and one tab stop moved by the arrows,
 * Home and End (Left and Right swap right to left; Up and Down in a vertical toolbar), remembered when Tab leaves and
 * comes back. Further than the pattern asks:
 *   - a text field keeps Left, Right, Home and End while its caret can still move that way, so typing and editing in
 *     a toolbar's search box work, and the next arrow at the field's edge leaves it;
 *   - with `toggles` on the host, a `<button aria-pressed>` toggles on a press, and a `role="radio"` checks on a press
 *     with its group's other radios unchecked, each after a cancelable `beforetoolbartoggle`, then `toolbartoggle`.
 *     Opt-in: a page whose framework renders `aria-pressed` from its own state would otherwise have it flipped behind
 *     its back (and flipped twice by its own handler);
 *   - an `<hr>` or `role="separator"` is a separator turned across the toolbar's axis;
 *   - with a `<button data-vera-part="more">` of the author's, a row too long for its toolbar stays one line and the rest is
 *     behind that button (`toolbar/overflow.ts`).
 * A control inside a popup the toolbar holds (a menu, a listbox, a dialog, a popover) or inside another toolbar is not
 * an item: that composite moves its own focus.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { rovingFocus, type RovingFocus } from '@verajs/hooks/roving-focus';
import { PROSE } from './diagnostics.js';
import { overflow } from './toolbar/overflow.js';
import { IMPORTANT, OUT, RULES, SHEET } from './toolbar/styles.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-toolbar', attributes: ['orientation', 'toggles'], ownsChildren: true } as const;

interface ToolbarHost extends HTMLElement {
  orientation: string | null;
  toggles: string | null;
}

/** Why a control toggled. */
export type ToolbarReason = 'pointer' | 'keyboard';
/** The detail of the toggle events: the item, whether it is on, and what did it. */
export type ToolbarToggleDetail = { item: Element; on: boolean; reason: ToolbarReason };

/** The roles a control can have; by role alone (no NATIVE match) the browser does not focus it. */
const ROLES = '[role="button"],[role="link"],[role="checkbox"],[role="radio"],[role="switch"],[role="spinbutton"],[role="combobox"],[role="menuitem"]';
/** What a toolbar item can be: the controls an author puts in one, native or by role. */
const CONTROL =
  'button,a[href],input:not([type="hidden"]),select,textarea,[contenteditable="true"],[contenteditable=""],[contenteditable="plaintext-only"],' +
  ROLES;
/** A container whose controls are not the toolbar's: a popup, a hidden subtree, or another toolbar. */
const OWNED = '[role="menu"],[role="listbox"],[role="dialog"],[role="tree"],[role="grid"],dialog,[popover],[hidden],[data-vera-toolbar]';
/**
 * A control the browser focuses itself, or one the author gave a `tabindex`. A control with one of ROLES and none of
 * these is given `tabindex="0"` before the roving stop starts, so it is a stop as a native button is (and Tab can enter
 * a toolbar made only of them).
 */
const NATIVE = '[tabindex],button,a[href],input,select,textarea,[contenteditable]';
/** Fields whose caret Left and Right move (an `<input>` of any type with a selection, `<textarea>`). */
const TEXT = 'textarea,[contenteditable="true"],[contenteditable=""],[contenteditable="plaintext-only"]';
/** Inputs whose Up and Down change the value (a spin), which a vertical toolbar must not take. */
const SPIN = /^(number|range|date|time|datetime-local|month|week)$/;

/** A field's caret, where the engine reports one: `<input type="email">` and `number` have none, so null. */
const caretOf = (field: Element): { start: number; end: number; length: number } | null => {
  const { selectionStart: start, selectionEnd: end, value } = field as HTMLInputElement;
  return typeof start === 'number' && typeof end === 'number' && typeof value === 'string' ? { start, end, length: value.length } : null;
};

/**
 * Whether the focused item keeps a key: a text field keeps Home and End, and keeps Left or Right while its caret can
 * still move that way (a selection collapses first, as the platform does). A field with no caret the engine reports
 * keeps both, so its own Left and Right still work (Tab leaves it): a date or time field moving between its segments, and
 * a contenteditable, whose caret is the document's selection, not the element's (a selection-based caret is a later
 * row). A range keeps Left and Right (they set its value); a select, a textarea and the spin-like inputs (number, range,
 * date, time, datetime-local, month, week) keep Up and Down, which a vertical toolbar would otherwise take.
 */
const keeps = (item: Element, event: KeyboardEvent): boolean => {
  const key = event.key;
  const input = item.localName === 'input' ? (item as HTMLInputElement).type : '';
  if (key === 'ArrowUp' || key === 'ArrowDown') return item.localName === 'select' || item.localName === 'textarea' || SPIN.test(input);
  if (input === 'range') return key === 'ArrowLeft' || key === 'ArrowRight';
  const text = item.matches(TEXT) || (input !== '' && !/^(button|submit|reset|checkbox|radio|color|file|image)$/.test(input));
  if (!text) return false;
  if (key === 'Home' || key === 'End') return true;
  const caret = caretOf(item);
  if (caret === null) return true;
  if (caret.start !== caret.end) return true;
  const rtl = item.matches(':dir(rtl)');
  const back = key === (rtl ? 'ArrowRight' : 'ArrowLeft');
  return back ? caret.start > 0 : caret.end < caret.length;
};

/**
 * Passed over by the arrows: a disabled control (by property, so the server render, whose DOM refuses `:disabled`, has
 * none) and one not rendered. An `aria-disabled` control stays reachable, as the APG asks, so a screen reader can find
 * it and hear why it is off. Asked only once focus is in the toolbar (see `start`), so `checkVisibility()`, which needs
 * style and boxes, never forces a layout while a page is building.
 */
const skip = (item: Element): boolean =>
  (item as HTMLButtonElement).disabled === true || (typeof (item as HTMLElement).checkVisibility === 'function' && !(item as HTMLElement).checkVisibility());

/** The author's More button, in this toolbar and not in a popup it holds or a toolbar nested in it. */
const moreOf = (host: Element): HTMLElement | null => {
  for (const found of host.querySelectorAll<HTMLElement>('button[data-vera-part="more"]')) if (found.parentElement?.closest(OWNED) === host) return found;
  return null;
};

export const setup = (host: ToolbarHost) => {
  if (__DEV__ && !host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby'))
    console.warn(diagnostic('toolbar', '<vera-toolbar>', 'toolbar-no-label', __DEV__ && PROSE['toolbar-no-label']()));

  /**
   * The toolbar's own controls, in document order: none inside a popup it holds or a toolbar nested in it. Read afresh on
   * every key and press (a query over the toolbar's subtree), so controls added or removed need no observer; at toolbar
   * sizes (tens of controls) that is cheap, and a cached list kept by an observer is the step if a large one shows it.
   */
  const items = (): Element[] => {
    const out: Element[] = [];
    for (const control of host.querySelectorAll(CONTROL)) {
      const owner = control.parentElement?.closest(OWNED);
      if (owner === null || owner === undefined || owner === host || !host.contains(owner)) out.push(control);
    }
    return out;
  };
  if (__DEV__)
    effect(() => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      /** Counted a task after connect, so a framework that appends the controls after the toolbar has run first. */
      const timer = win.setTimeout(() => {
        if (items().length < 3) console.warn(diagnostic('toolbar', '<vera-toolbar>', 'toolbar-few', __DEV__ && PROSE['toolbar-few']()));
      }, 0);
      return () => win.clearTimeout(timer);
    });

  /** One effect, timed as layout so the sheet is in before the first paint: it adopts the sheet (again in a new root after a move) and follows `orientation`. */
  effect(() => {
    adoptOwnSheet(host, SHEET, RULES, IMPORTANT);
    /** The host's own window, for its events: one adopted into another document fires there. */
    const win = host.ownerDocument.defaultView ?? globalThis;
    const vertical = host.orientation === 'vertical';
    /** What it writes on the host and the author's controls, given back at the release where it is still as written. */
    const lent = borrow();
    lent.write(host, 'data-vera-toolbar', '');
    if (!host.hasAttribute('role')) lent.write(host, 'role', 'toolbar');
    lent.write(host, 'aria-orientation', vertical ? 'vertical' : null);
    /**
     * The roving tab stop starts when focus first enters the toolbar, not at setup. Until then every control is its own
     * tab stop, exactly as the served markup is, and the browser's Tab already passes over one it does not render; so
     * setup writes no tabindex on a native control and does not ask whether a control is rendered, which needs style.
     * The first focus lands on a control the page renders, and that control becomes the stop.
     */
    let roving: RovingFocus | null = null;
    const start = (focused: Element | null) => {
      if (roving !== null) return;
      host.removeEventListener('focusin', onFirstFocus);
      roving = rovingFocus(host, { items, orientation: vertical ? 'vertical' : 'horizontal', skip, keeps });
      /** The focusin that started it reached no listener of the hook's (added during its dispatch): the focused control is made the stop here. */
      if (focused !== null && items().includes(focused)) roving.focus(focused);
    };
    const onFirstFocus = (event: FocusEvent) => start(event.target as Element);
    let more: HTMLElement | null = null;
    let unfold: (() => void) | null = null;
    /** A tab stop that went behind the More button would leave the toolbar with none: it moves to the button, or to the first control when that is gone too. */
    const folded = () => {
      const stop = roving === null ? undefined : items().find((item) => item.getAttribute('tabindex') === '0');
      if (stop !== undefined && stop.closest(`[${OUT}]`) !== null) roving?.refresh(more ?? undefined);
    };
    /** The More button, found again as the children change. A server lays nothing out: it serves every control as written. */
    const follow = (): void => {
      if (isServer()) return;
      const now = /*@__NOINLINE__*/ moreOf(host);
      if (now === more) return;
      unfold?.();
      more = now;
      unfold = now === null ? null : /*@__NOINLINE__*/ overflow(host, now, vertical, lent, { items, skip, folded });
    };
    /**
     * Separators run across the toolbar (a vertical line in a horizontal toolbar), where the author said no other way; and
     * role-only controls are made reachable until the stop starts (an owned popup's are its own). Again for what a framework adds later.
     */
    const wire = (): void => {
      /*@__NOINLINE__*/ follow();
      for (const separator of host.querySelectorAll(':scope hr, :scope [role="separator"]')) {
        lent.write(separator, 'role', 'separator');
        if (!separator.hasAttribute('aria-orientation') || lent.isOurs(separator, 'aria-orientation'))
          lent.write(separator, 'aria-orientation', vertical ? 'horizontal' : 'vertical');
      }
      if (roving !== null) {
        const list = items();
        /** The stop may have been removed, which leaves every other control out of the Tab order; and one added is a stop of its own until this. */
        if (list.some((item) => !skip(item))) return roving.refresh();
        /**
         * None can take it now, as in a toolbar that is hidden or all disabled, and nothing tells when that ends: the stop waits where
         * it is. With it gone too, each control is a stop of its own again, as before the first focus, and the next focus starts the group anew.
         */
        if (list.some((item) => item.getAttribute('tabindex') === '0')) return;
        roving.release();
        roving = null;
        host.addEventListener('focusin', onFirstFocus);
      }
      for (const control of host.querySelectorAll(ROLES)) {
        if (control.matches(NATIVE)) continue;
        const owner = control.parentElement?.closest(OWNED);
        if (owner === null || owner === undefined || owner === host || !host.contains(owner)) lent.write(control, 'tabindex', '0');
      }
    };
    wire();
    const observer = new win.MutationObserver(wire);
    observer.observe(host, { childList: true, subtree: true });
    host.addEventListener('focusin', onFirstFocus);
    let live = true;
    /**
     * Focus already inside (a served control the user focused before the script, or the effect re-running while a
     * control has it) starts the stop at once. Asked from a microtask, so toolbars set up in one task ask together after
     * their setups, not each between two others' attribute writes. `live` turns false at this run's cleanup, so a
     * microtask arriving after it starts nothing.
     */
    queueMicrotask(() => {
      if (!live) return;
      /** The root's own: in a shadow root the document's is the shadow host. */
      const active = (host.getRootNode() as Document | ShadowRoot).activeElement;
      if (active !== null && active !== host && host.contains(active)) start(active);
    });

    /** A pressed toggle flips; a radio checks and unchecks its group's others. Each asks first, cancelably. */
    const toggle = (item: Element, reason: ToolbarReason) => {
      const radio = item.getAttribute('role') === 'radio';
      const state = radio ? 'aria-checked' : 'aria-pressed';
      const on = radio || item.getAttribute(state) !== 'true';
      if (radio && item.getAttribute(state) === 'true') return;
      const detail: ToolbarToggleDetail = { item, on, reason };
      if (!item.dispatchEvent(new win.CustomEvent('beforetoolbartoggle', { detail, bubbles: true, cancelable: true }))) return;
      if (radio) {
        const group = item.closest('[role="radiogroup"]') ?? host;
        for (const other of group.querySelectorAll('[role="radio"][aria-checked="true"]')) if (other !== item) other.setAttribute('aria-checked', 'false');
      }
      item.setAttribute(state, String(on));
      item.dispatchEvent(new win.CustomEvent('toolbartoggle', { detail, bubbles: true }));
    };

    const onClick = (event: MouseEvent) => {
      if (host.toggles === null) return;
      const item = (event.target as Element).closest?.('[aria-pressed],[role="radio"]');
      if (item === null || item === undefined || !items().includes(item)) return;
      if ((item as HTMLButtonElement).disabled === true || item.getAttribute('aria-disabled') === 'true') return;
      /** detail 0: a click no pointer made (Space or Enter on a button, a screen reader's), so the reason is the key. */
      toggle(item, event.detail === 0 ? 'keyboard' : 'pointer');
    };

    /** Space and Enter press a control that is not a native button (a `<span role="radio">`), as a button's would. */
    const onKey = (event: KeyboardEvent) => {
      if (host.toggles === null || (event.key !== ' ' && event.key !== 'Enter')) return;
      const item = event.target as Element;
      if (item.localName === 'button' || item.localName === 'a' || item.localName === 'input' || !item.matches?.('[aria-pressed],[role="radio"],[role="button"]')) return;
      if (!items().includes(item)) return;
      event.preventDefault();
      (item as HTMLElement).click();
    };

    host.addEventListener('click', onClick);
    host.addEventListener('keydown', onKey);
    return () => {
      host.removeEventListener('click', onClick);
      host.removeEventListener('keydown', onKey);
      live = false;
      host.removeEventListener('focusin', onFirstFocus);
      observer.disconnect();
      unfold?.();
      roving?.release();
      lent.giveBack();
    };
  }, { timing: 'layout' });
};
