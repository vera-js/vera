/**
 * **<vera-tabs>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's tabs and panels, wired in place. A direct child marked `slot="tabs"` holds the author's `<button>`s; the
 * host's other element children are the panels. Before the script runs they are buttons and sections (served markup
 * carries `hidden` on the inactive panels). After it, the element sets the roles, the ids and the `aria-*` wiring, one
 * tab stop moved by the arrows (`@verajs/hooks/roving-focus`), and shows one panel. It renders nothing: the indicator
 * under the selected tab is the container's own `::after`, anchored to that tab by CSS anchor positioning, so it
 * follows a tab's resize, a late font or a transform with no measurement.
 *
 * **Pairing**: a panel is found by key first (its `data-value`, or the id a tab's `aria-controls` names, matched to
 * the tab's `value`), and by order only when no key matches, skipping headings. **Events**: a user's selection fires
 * `beforetabchange` (cancelable, except one from find-in-page, which the browser has already revealed) and then
 * `tabchange`, both bubbling with `detail: { value, previous, reason }`; a write to `value` fires nothing. Not
 * `change`: a form control inside a panel fires a bubbling `change` through the host.
 */
import { effect } from '@verajs/core';
import { adoptOwnSheet, nextId, scrollWhole, TABBABLE } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { rovingFocus } from '@verajs/hooks/roving-focus';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './tabs/styles.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-tabs', attributes: ['value', 'activation', 'orientation', 'findable'], ownsChildren: true } as const;

/** What `define` hands the setup: the element, with its declared attributes as props. */
interface TabsHost extends HTMLElement {
  value: string | null;
  activation: string | null;
  orientation: string | null;
  findable: string | null;
}

/** Why the selected tab changed: a press, a key, find-in-page reaching a hidden panel, or the selected tab disabled. */
export type TabChangeReason = 'pointer' | 'keyboard' | 'find' | 'disabled';
/** `beforetabchange` and `tabchange`'s detail. */
export type TabChangeDetail = { value: string; previous: string | null; reason: TabChangeReason };

/** A tab's key: its `value`, else its position. */
const keyOf = (tab: Element, index: number): string => tab.getAttribute('value') || String(index);
const isHeading = (node: Element): boolean => /^h[1-6]$/.test(node.localName);
const off = (tab: Element): boolean => (tab as HTMLButtonElement).disabled === true || tab.getAttribute('aria-disabled') === 'true';
/**
 * `hidden="until-found"` where the engine has it: find-in-page reaches the panel and fires `beforematch`. Both halves
 * are asked: the event, and the `content-visibility` the engine hides such a panel with (jsdom has the event and hides
 * every `[hidden]` with `display: none`).
 */
const UNTIL_FOUND =
  typeof HTMLElement !== 'undefined' && 'onbeforematch' in HTMLElement.prototype && typeof CSS !== 'undefined' && CSS.supports('content-visibility', 'hidden');

/** On a panel this element gave `tabindex="0"`, so it takes back only its own. On the panel, not in the setup: an element put back later is set up anew. */
const STOP = '_$veraTabsStop$';
type Stopped = Element & { [STOP]?: boolean };

/**
 * Development: how many tabs and panels there are now, where they are paired by order and the two differ, else null. A panel elsewhere on the page that the
 * author's `aria-controls` names is one too: the page shows it. `written` holds the ids the element wrote itself.
 */
const miscount = (host: Element, list: Element, written: WeakMap<Element, string>): [string, string] | null => {
  const all = [...list.children];
  const others = [...host.children].filter((child) => child !== list);
  const named = all.map((tab) => {
    const id = tab.getAttribute('aria-controls');
    return id === written.get(tab) ? null : id;
  });
  if (all.some((tab, index) => others.some((child) => child.getAttribute('data-value') === keyOf(tab, index) || (child.id !== '' && child.id === named[index])))) return null;
  const root = host.getRootNode() as Document | ShadowRoot;
  const count = others.filter((child) => !isHeading(child)).length + named.filter((id) => id !== null && root.getElementById?.(id)).length;
  return count === all.length ? null : [String(all.length), String(count)];
};

export const setup = (host: TabsHost) => {
  host.setAttribute('data-vera-tabs', '');
  /**
   * The host's own window, for its events and observer: one adopted into another document fires and observes there.
   * Read again by the wiring effect, which core runs again on a move; the setup itself is kept.
   */
  let win = host.ownerDocument.defaultView ?? globalThis;
  effect(() => adoptOwnSheet(host, SHEET, RULES), { timing: 'layout' });

  /** The list in the host now: one a renderer appends after the host, or puts in another's place, is taken when it comes. */
  let list: Element | null = null;
  /** Takes the list that is there. True where it is another one. */
  const take = (): boolean => {
    const now = host.querySelector(':scope > [slot="tabs"]');
    if (now === list) return false;
    list = now;
    now?.setAttribute('role', 'tablist');
    now?.setAttribute('data-vera-part', 'tablist');
    now?.setAttribute('data-vera-tabs', '');
    return true;
  };
  take();
  const id = nextId('vt');
  /** Counted, not a tab's place: one put before the others would take an id already given. */
  let minted = 0;

  /** Each development warning once per element: `apply` runs at every change to the tabs. True the first time. */
  const said = new Set<string>();
  const first = (code: string): boolean => !said.has(code) && !!said.add(code);

  const tabs = (): Element[] => (list === null ? [] : [...list.children]);
  /** The panels, paired with `all` by key, else by order over the host's other children that are not headings. */
  const panels = (all: Element[]): (Element | null)[] => {
    /** One pass over the host's children: each by its key and by its id (the first holder of each wins, as in order). */
    const byKey = new Map<string, Element>();
    const byId = new Map<string, Element>();
    const ordered: Element[] = [];
    for (const child of host.children) {
      if (child === list) continue;
      const value = child.getAttribute('data-value');
      if (value !== null && !byKey.has(value)) byKey.set(value, child);
      if (child.id !== '' && !byId.has(child.id)) byId.set(child.id, child);
      if (!isHeading(child)) ordered.push(child);
    }
    const keyed: (Element | null)[] = [];
    let found = false;
    for (let index = 0; index < all.length; index++) {
      const named = all[index].getAttribute('aria-controls');
      const key = byKey.get(keyOf(all[index], index));
      const panel = key ?? (named === null ? undefined : byId.get(named)) ?? null;
      /** An id this element wrote keeps a pair made by order together; it is no key of the author's. */
      if (panel !== null && (key !== undefined || named !== controls.get(all[index]))) found = true;
      keyed.push(panel);
    }
    if (found) return keyed;
    /** Development: a task later, once the page has drawn the panels it draws after their tabs, inside the host or elsewhere. */
    if (__DEV__ && !said.has('tabs-count-mismatch'))
      win.setTimeout(() => {
        const found = list === null || !host.isConnected ? null : miscount(host, list, controls);
        if (found !== null && first('tabs-count-mismatch'))
          console.warn(diagnostic('tabs', '<vera-tabs>', 'tabs-count-mismatch', __DEV__ && PROSE['tabs-count-mismatch'](...found)));
      }, 0);
    const left = ordered.filter((panel) => !keyed.includes(panel));
    return keyed.map((panel) => panel ?? left.shift() ?? null);
  };

  /**
   * **The line under the chosen tab, played from the tab before.** Its place is the sheet's (an anchored `::after` of the list); a transition of that place does not
   * move in every engine, a transform does. Read before anything is written. A change in the middle of a move goes on from where the line is drawn: its computed
   * transform is what the running move has it short of the last tab, and the newer move is the one that shows. Only our own line is played: under another look, or
   * none, or without anchors, the name is not on it.
   */
  const slide = (from: Element, to: Element, list: Element): void => {
    /** First: jsdom has no `animate`, and says "not implemented" to the pseudo-element read below. */
    if (typeof list.animate !== 'function') return;
    const drawn = win.getComputedStyle(list, '::after') as CSSStyleDeclaration & { positionAnchor?: string };
    if (drawn.positionAnchor !== '--_vera-tabs' || win.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const down = host.orientation === 'vertical';
    /** In the list's own pixels: a box in the window has a transform around the tabs in it. */
    const [a, b] = [from, to] as HTMLElement[];
    if (a.offsetWidth === 0 || b.offsetWidth === 0) return;
    const { a: across, d: along, e: x, f: y } = new win.DOMMatrix(drawn.transform);
    const [wide, high] = down ? [1, (along * a.offsetHeight) / b.offsetHeight] : [(across * a.offsetWidth) / b.offsetWidth, 1];
    const [left, top] = [a.offsetLeft - b.offsetLeft + x, a.offsetTop - b.offsetTop + (down ? 0 : a.offsetHeight - b.offsetHeight) + y];
    /** No end is written: it is what the sheet or the page has there, a transform of the page's own too. */
    list.animate([{ transform: `matrix(${wide},0,0,${high},${left},${top})`, offset: 0 }], { duration: 160, easing: 'ease', pseudoElement: '::after' });
  };

  let current: string | null = null;
  /** The selected tab itself: one with no `value` is keyed by its place, which another tab can take. */
  let selected: Element | null = null;
  /** A `value` written before its tab is there: the tab is selected when it comes, unless the user has chosen meanwhile. */
  let asked: string | null = null;
  /** The panel id this element wrote on a tab: another `aria-controls` is the author's key, its panel perhaps still to come. */
  const controls = new WeakMap<Element, string>();
  /**
   * Puts the tab stop on the selected tab while focus is elsewhere; none while disconnected. With `keep` (wiring set up
   * again, as a `findable` change does) and focus on a tab, that tab keeps the stop, so Shift+Tab leaves the list; with
   * focus inside a tab (a close button in it), the selected tab keeps it.
   */
  let home: ((keep?: boolean) => void) | undefined;
  /** The panel shown, hidden where its tab is taken out before it. */
  let showing: Element | null = null;
  /**
   * APG: the shown panel takes focus itself while it holds nothing Tab stops on. Only the shown one: a panel hidden "until-found" keeps its box, so a tabindex
   * left on it keeps it in the Tab order (measured on Chromium, Firefox and WebKit: Tab from the tabs reached the first, hidden panel). Taken back from the shown
   * panel while it has the focus, the focus would be lost: it waits for the focus to leave.
   */
  const stopAt = (panel: Element, shown: boolean): void => {
    const takesFocus = shown && panel.querySelector(TABBABLE) === null;
    if (takesFocus && !panel.hasAttribute('tabindex')) {
      panel.setAttribute('tabindex', '0');
      (panel as Stopped)[STOP] = true;
    } else if (!takesFocus && (panel as Stopped)[STOP] === true && !(shown && (panel.getRootNode() as Document | ShadowRoot).activeElement === panel)) {
      panel.removeAttribute('tabindex');
      (panel as Stopped)[STOP] = false;
    }
  };
  /** Watches the shown panel while its tabindex is ours, since a page may fill it as it is shown or later; none while disconnected. */
  let watchPanel: (() => void) | undefined;

  /** `findable` as the last `apply` read it: the wiring effect reads it too, and applies again when it has changed. */
  let findable: string | null = null;
  /** An attribute written only where it differs: `apply` runs at every change to the tabs, and most of what it writes is already so. */
  const put = (node: Element, name: string, value: string): void => {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  };

  /** The roles, ids and wiring, and which panel shows: run at setup, on every change to the tabs, and on a selection. */
  const apply = () => {
    findable = host.findable;
    /** No tabs to pair: the panels stay as they are, and a `value` waits. */
    if (list === null) return;
    const all = tabs();
    const paired = panels(all);
    const live = (tab: Element | undefined): boolean => tab !== undefined && (tab as HTMLButtonElement).disabled !== true;
    let index = -1;
    if (asked !== null) {
      index = all.findIndex((tab, i) => keyOf(tab, i) === asked);
      if (index >= 0) asked = null;
      if (!live(all[index])) index = -1;
    }
    if (index < 0 && selected !== null && live(selected)) index = all.indexOf(selected);
    if (index < 0) index = all.findIndex((tab, i) => keyOf(tab, i) === current && live(tab));
    if (index < 0) index = all.findIndex((tab) => !off(tab));
    current = index < 0 ? null : keyOf(all[index], index);
    selected = all[index] ?? null;
    const before = all.find((tab, i) => i !== index && tab.getAttribute('aria-selected') === 'true');
    if (before !== undefined && selected !== null) slide(before, selected, list);
    for (let i = 0; i < all.length; i++) {
      const tab = all[i];
      if (__DEV__ && tab.localName !== 'button' && first('tabs-not-button'))
        console.warn(diagnostic('tabs', '<vera-tabs>', 'tabs-not-button', __DEV__ && PROSE['tabs-not-button']()));
      const panel = paired[i];
      if (!tab.id) tab.id = `${id}-tab-${minted++}`;
      put(tab, 'role', 'tab');
      put(tab, 'aria-selected', String(i === index));
      if (panel === null) {
        if (tab.getAttribute('aria-controls') === controls.get(tab)) tab.removeAttribute('aria-controls');
        continue;
      }
      if (!panel.id) panel.id = `${id}-panel-${minted++}`;
      if (tab.getAttribute('aria-controls') !== panel.id) {
        tab.setAttribute('aria-controls', panel.id);
        controls.set(tab, panel.id);
      }
      stopAt(panel, i === index);
      if (i === index) {
        put(panel, 'role', 'tabpanel');
        put(panel, 'aria-labelledby', tab.id);
        if (panel.hasAttribute('hidden')) panel.removeAttribute('hidden');
      } else {
        put(panel, 'hidden', UNTIL_FOUND && findable !== 'false' ? 'until-found' : '');
        /** Hidden until found it keeps its box, and with a role or a name it would be an empty tab panel to a screen reader. */
        panel.removeAttribute('role');
        panel.removeAttribute('aria-labelledby');
      }
    }
    if (showing !== null && showing.parentNode === host && !paired.includes(showing)) showing.setAttribute('hidden', '');
    showing = paired[index] ?? null;
    watchPanel?.();
    if (current !== null && host.getAttribute('value') !== current) host.setAttribute('value', current);
    home?.();
    if (__DEV__ && UNTIL_FOUND) {
      const hidden = paired.find((panel) => panel?.getAttribute('hidden') === 'until-found');
      if (hidden && host.ownerDocument.defaultView?.getComputedStyle(hidden).display === 'none' && first('tabs-until-found-blocked'))
        console.warn(diagnostic('tabs', '<vera-tabs>', 'tabs-until-found-blocked', __DEV__ && PROSE['tabs-until-found-blocked']()));
    }
  };

  /** A user's selection: `beforetabchange` (not cancelable for a find), then the change, then `tabchange`. */
  const choose = (key: string, reason: TabChangeReason) => {
    if (key === current) {
      /** The user is on it by their own press: a `value` still waiting for its tab no longer takes it from them. */
      asked = null;
      return;
    }
    const detail: TabChangeDetail = { value: key, previous: current, reason };
    if (!host.dispatchEvent(new win.CustomEvent('beforetabchange', { detail, bubbles: true, cancelable: reason !== 'find' }))) return;
    asked = null;
    selected = null;
    current = key;
    apply();
    if (selected !== null) reveal(selected);
    host.dispatchEvent(new win.CustomEvent('tabchange', { detail, bubbles: true }));
  };

  /** Scrolls the list's own box alone: `scrollIntoView` would scroll the page too. */
  const reveal = (tab: Element): void => {
    if (list === null || list.scrollWidth <= list.clientWidth && list.scrollHeight <= list.clientHeight) return;
    const [at, box] = [tab.getBoundingClientRect(), list.getBoundingClientRect()];
    scrollWhole(list, 'scrollLeft', at.left < box.left ? at.left - box.left : Math.max(0, at.right - box.right));
    scrollWhole(list, 'scrollTop', at.top < box.top ? at.top - box.top : Math.max(0, at.bottom - box.bottom));
  };

  asked = host.value;
  apply();
  /** The `value` attribute or property: a write from code shows its tab and fires nothing. */
  effect(() => {
    const value = host.value;
    if (value !== null && value !== current) {
      asked = value;
      apply();
      if (selected !== null && current === value) reveal(selected);
    }
  });

  /** One list's listeners and its tab stop. */
  const wire = (list: Element, vertical: boolean): (() => void) => {
    if (vertical) list.setAttribute('aria-orientation', 'vertical');
    else list.removeAttribute('aria-orientation');
    const roving = rovingFocus(list, {
      items: tabs,
      orientation: vertical ? 'vertical' : 'horizontal',
      /** Native `disabled` is skipped; `aria-disabled` stays reachable and cannot be chosen (APG). */
      skip: (tab) => (tab as HTMLButtonElement).disabled === true,
      onMove: (tab) => {
        if (host.activation === 'manual' || tab.getAttribute('aria-disabled') === 'true') return;
        choose(keyOf(tab, tabs().indexOf(tab)), 'keyboard');
      },
    });
    home = (keep = false) => {
      const focused = (list.getRootNode() as Document | ShadowRoot).activeElement;
      const inside = focused !== null && list.contains(focused);
      if (inside && !keep) return;
      const all = tabs();
      const tab = inside && all.includes(focused) ? focused : all.find((each) => each.getAttribute('aria-selected') === 'true');
      if (tab !== undefined) roving.refresh(tab);
    };
    home(true);
    /** With manual activation focus may leave from another tab. */
    const onFocusOut = (event: Event) => {
      if (!list.contains((event as FocusEvent).relatedTarget as Node | null)) home?.();
    };
    /** A press, or Enter and Space on a `<button>` (a click with `detail` 0). */
    const onClick = (event: Event) => {
      const tab = (event.target as Element).closest?.('[role="tab"]');
      if (tab == null || tab.parentElement !== list || off(tab)) return;
      choose(keyOf(tab, tabs().indexOf(tab)), (event as MouseEvent).detail === 0 ? 'keyboard' : 'pointer');
    };
    list.addEventListener('click', onClick);
    list.addEventListener('focusout', onFocusOut);
    return () => {
      home = undefined;
      list.removeEventListener('click', onClick);
      list.removeEventListener('focusout', onFocusOut);
      roving.release();
    };
  };

  /** The listeners, the observer and the tab stop, undone on removal and set again on a move (core's effect rule). */
  effect(() => {
    win = host.ownerDocument.defaultView ?? globalThis;
    /** `findable` changed since the panels were hidden: hidden again, the new way. Or the list did, while the host was out of the page. */
    if (take() || host.findable !== findable) apply();
    const vertical = host.orientation === 'vertical';
    let unwire = list === null ? undefined : wire(list, vertical);
    /**
     * Tabs added, removed, renamed or disabled later: the wiring is applied again; a disabled selected tab hands over.
     * What changes inside a tab (a count in its label, a disabled control in it) is not the tabs' change: only children
     * added to or taken from the list or the host, and a tab's own attributes, apply.
     */
    const observer = new win.MutationObserver((records) => {
      const counts = ({ type, target }: MutationRecord): boolean =>
        type === 'childList' ? target === list || target === host : (target as Node).parentNode === list;
      if (!records.some(counts)) return;
      const [before, node, waiting] = [current, selected, asked];
      const other = take();
      if (other) unwire?.();
      apply();
      if (other) {
        unwire = list === null ? undefined : wire(list, vertical);
        observer.disconnect();
        watch();
      }
      /** Not where the selected tab only has another place, nor where a `value` written before has found its tab. */
      if (before !== null && current !== null && current !== before && selected !== node && asked === waiting)
        host.dispatchEvent(new win.CustomEvent('tabchange', { detail: { value: current, previous: before, reason: 'disabled' }, bubbles: true }));
    });
    const watch = (): void => {
      if (list !== null) observer.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'value'] });
      /** The panels are the host's children, and may come after their tabs, as the list may come after the host. */
      observer.observe(host, { childList: true });
    };
    watch();
    const late = new win.MutationObserver(() => again());
    const again = (): void => {
      if (showing !== null) stopAt(showing, true);
      watchPanel?.();
    };
    watchPanel = () => {
      late.disconnect();
      if ((showing as Stopped | null)?.[STOP] !== true) return;
      late.observe(showing as Element, { childList: true, subtree: true });
      showing?.addEventListener('blur', again, { once: true });
    };
    again();
    /** Find-in-page reached a hidden panel: its tab is chosen (the browser has already shown it). */
    const onMatch = (event: Event) => {
      const all = tabs();
      const index = panels(all).findIndex((panel) => panel !== null && panel.contains(event.target as Node));
      if (index >= 0) choose(keyOf(all[index], index), 'find');
    };
    host.addEventListener('beforematch', onMatch);
    /** Development: a task later, so a framework that appends the list after the host has run. */
    const timer = __DEV__
      ? win.setTimeout(() => {
          if (list === null && first('tabs-no-list')) console.warn(diagnostic('tabs', '<vera-tabs>', 'tabs-no-list', __DEV__ && PROSE['tabs-no-list']()));
        }, 0)
      : 0;
    return () => {
      if (__DEV__) win.clearTimeout(timer);
      observer.disconnect();
      late.disconnect();
      watchPanel = undefined;
      host.removeEventListener('beforematch', onMatch);
      unwire?.();
    };
  });
};
