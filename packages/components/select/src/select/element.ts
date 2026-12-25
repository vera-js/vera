/**
 * `<vera-select>` — the styled select over `@verajs/hooks/selectable`' `selectable`.
 *
 * The division of labor: this file owns markup, styles, slots, form association and events; the
 * controller owns state, the menu's keys, typeahead, selection and dismissal; `./trigger.ts` owns the combobox
 * trigger and the search line. The template renders and binds **our** nodes reactively; nodes the user slots in
 * are handed to the trigger's `attach`, which wires them imperatively. Both kinds run the same handlers, so
 * default and supplied markup cannot drift.
 *
 * Modes: shadow root by default; the `light` attribute (read at connect — a root cannot be
 * un-attached) renders the same template into the element, where the same stylesheet is hoisted
 * per tag by `@verajs/styles`. The template is identical in both, and what its slots DO in light
 * mode depends on the consumer: with `@verajs/renderer/slots` wired they distribute, verified
 * against the shadow mode's own assignment as the oracle — a `slot="trigger"` button lands in the
 * same position either way. Without it they are inert wrappers showing their fallback, and the
 * renderer says so once per tag in development. Both are supported; only the second was true when
 * this component was written.
 *
 * The accessible name is resolved from the host's `aria-label`, else from an associated
 * `<label for>` through `ElementInternals.labels` — reflected onto the trigger, because the
 * boundary means a label outside cannot reference a node inside. wp-omni's select accepted an
 * aria-label and dropped it for a year; the test for this is the regression test that lesson
 * demands.
 *
 * Per-instance state lives in a module WeakMap rather than class fields: the shared lint rule
 * bans instance fields on custom elements (a field initializer runs at upgrade and clobbers any
 * property assigned before it), and `declare` cannot carry the values these need.
 */
import { createStore, effect, html, init } from '@verajs/core';
import { spread } from '@verajs/renderer/spread';
import { keyed } from '@verajs/renderer/keyed';
import { selectable, type SelectOption } from '@verajs/hooks/selectable';
import { slotted } from '@verajs/renderer/slots';
import { SELECT_SHEET } from './styles.js';
import { contentName, createStandIn, nextId, ownLabel, type StandIn, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { parseLightOptions } from './parse-options.js';
import { createTrigger } from './trigger.js';
import type { Segment, SelectWindow } from '../window/window.js';

/**
 * **Past this many options a select draws only the rows in view**, and loads `./window` to do it. Most selects have a
 * dozen options and pay one comparison. Proposed 200 from the design; the race sets it at the count where drawing a
 * window starts to win the open.
 */
const LONG = 200;
/** The rows a long select draws while its window loads: about one view of them. */
const WAITING = 40;

/**
 * Loads the window the first time a select's options pass `LONG`, so the first open finds it there. Its store is made
 * here, on the long path only: a short select's setup makes nothing for it. A load that fails (a page without the file, a
 * dropped network) is said once, and the list draws whole, as a short one does.
 */
const longList = (entry: Internal, host: Element, open: ParentNode | null): void => {
  if (entry.win !== undefined) return;
  entry.win = null;
  /**
   * **A list that goes long while open keeps its place** by being read here, as its options cross into the window and
   * before their first draw: WebKit on Windows otherwise dropped the list to its top at that draw, every time (Playwright's
   * WebKit, 2026-12-12; Chromium and Firefox there, and every engine on macOS and Linux, kept it), and one read of where
   * it is before that draw kept it on all three. The read is stored, not dropped: the bundles are minified with
   * `pure_getters`, which removes a property read whose value is unused (a test reads the built files for this store).
   * Only the first crossing reads: a list that goes short and long again while open has its window by then, which holds
   * the place itself (the place was lost only before any window existed).
   */
  if (open !== null) entry.crossedAt = open.querySelector?.<HTMLElement>('[part="list"]')?.scrollTop ?? -1;
  const tick = (entry.tick = createStore({ frame: 0 }));
  /**
   * -1 until an open reads it: a list that goes long while open has no open of its own to place, so the window, which
   * first sees it open, reads its place as the reader's and keeps it (a read taken now would send it to the open's place).
   */
  const mark = (entry.mark = { $at: -1 });
  import('@vera-components/select/window').then(
    ({ createWindow }) => {
      entry.win = createWindow(() => tick.frame++, mark);
      tick.frame++;
    },
    (error: unknown) => {
      entry.win = false;
      tick.frame++;
      console.warn(diagnostic('select', `<${host.localName}>`, 'select-window-failed', __DEV__ && PROSE['select-window-failed'](String(error))));
    }
  );
};

/**
 * A shadow root is its own ID scope; a LIGHT host's ids land in the page document beside everyone
 * else's. Two `<vera-select light>` on one page therefore both wrote `id="listbox"` and `id="opt-0"`,
 * and the second one's `aria-controls`/`aria-activedescendant` resolved to the FIRST one's listbox
 * and options — every light-mode select after the first pointed a screen reader at another widget.
 *
 * So every id this component writes is scoped to the instance that wrote it. One code path: in a
 * shadow root the prefix is redundant and harmless, and having both modes emit the same shape is
 * worth more than the handful of bytes.
 *
 * A counter, not a random value, because these ids have to survive a server render: the markup
 * carries them and the client has to arrive at the same ones. A counter matches whenever the
 * components are instantiated in the same order, which is what hydrating a server-rendered page
 * does. `<vera-select>` is not server-rendered today, so this is design rather than a fix — but it
 * is the reason not to reach for `randomUUID`. The counter is the library's one (`nextId`), shared by every
 * copy, because two copies on one page (`vera-select.min.js` beside an app bundle defining its own tag)
 * each counting from one gave both a `vs1` — and one menu anchored under the other's trigger.
 */

type Internal = {
  select: ReturnType<typeof selectable> | null;
  /** The combobox trigger and search line (`./trigger.ts`), made with the controller. */
  trigger: ReturnType<typeof createTrigger> | null;
  /** This instance's id prefix — see the note above `Internal`. */
  uid: string;
  /** Values assigned after upgrade but before connect wait here for the controller. Value
   *  entries may be strings — resolvable only once options are known, so resolution waits. */
  pending: { options: SelectOption[]; value: (string | SelectOption)[] };
  /** Light or shadow, decided at the FIRST connect and kept: see `connectedCallback`. */
  light?: boolean;
  /** What the last `options` / `value` set showed, as plain values — see `shown`. */
  shownOptions?: Shown[];
  shownValue?: string[];
  internals: ElementInternals | undefined;
  /**
   * Observed attributes mirrored into a store as real values the template reads. The first cut
   * was a `tick` counter read as `void host.tick` — which the production minifier deleted as a
   * useless expression, so attribute changes re-rendered in development and silently never in
   * production. A value the output genuinely uses cannot be eliminated.
   */
  host: { attrs: Record<string, string | null>; formDisabled: boolean };
  /** The window the element is in at its last connect: its timers, frames and listeners are that window's, and are cleared there. */
  view: Window & typeof globalThis;
  /** Whether a debounce that is no whole number was said: once an element, not at each key. */
  saidDebounce: boolean;
  /** The debounce timer for the `filter` event. */
  timer: number | undefined;
  /** True while the option list comes from light-DOM markup, or none has come yet — the mutation observer's gate. */
  htmlSourced: boolean;
  /** That observer, while it watches: `options` lets it go. */
  watch: MutationObserver | undefined;
  /** Nobody has chosen, and no value was asked by property: a `selected` that comes into the markup still chooses its option, as in a native select. */
  seeding: boolean;
  /** A slotted trigger opts out of the anchor tier: anchor names are tree-scoped, and whether a
   *  light-DOM anchor is visible to a shadow menu is the open cross-root question (SELECT-V2 §4). */
  slottedTrigger: boolean;
  /** Opened, and the frame that focuses the search has not come. */
  awaiting: boolean;
  /**
   * The long list's window (`./window`): undefined until the options first pass `LONG`, null while it loads, false where
   * it could not load. Decided by the whole count, never the filtered one, so a search that narrows a long list keeps the
   * same list and rows.
   */
  win?: SelectWindow | null | false;
  /** A long list's open, as the element saw it (see window.ts `createWindow`); made with the window's store. */
  mark?: { $at: number };
  /**
   * Where an open list was as its options crossed into the window: kept only so the read that takes it stays in the
   * built file (see `longList`); nothing reads it.
   */
  crossedAt?: number;
  /** Read by a long list's draw, so its load and a scroll that brings other rows into view draw again. */
  tick?: { frame: number };
  /** The close-animation timer before hidePopover(). */
  hideTimer: number | undefined;
  /** While open: re-chooses the list's side after a scroll or resize, once a frame (`follow`). */
  follow: (() => void) | undefined;
  /** The pending frame of `follow`, 0 when none. */
  frame: number;
  /** Over the trigger while open, where a transform makes the engine place the list without it; made at the first open. */
  standIn: StandIn | undefined;
  /** What `selected` attributes declare now — form reset restores THIS, not emptiness. */
  defaults: SelectOption[];
  /** What the property, or else the `value` attribute, asked for before the first drawing: a reset's where no `selected` says one. The option itself where there is one, so its label outlives the list; else as given, and looked up at the reset. */
  given: (string | SelectOption)[];
  /** `''` was asked for and no option has that value: nothing is chosen until one that has it comes. */
  blank: boolean;
  /** With `sizing="options"`: the longest labels of the options they were read from, kept until those are others (see `longest`). */
  sized?: { of: SelectOption[]; labels: string };
};

/**
 * The anchor tier: top-layer popover + CSS anchor positioning, feature-detected on the specific
 * things used (never the family name). One tier condition, computed once — the fallback is the
 * existing menu, untouched.
 */
const ANCHOR_TIER =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('top: anchor(bottom)') &&
  CSS.supports('position-area: block-end') &&
  typeof HTMLElement !== 'undefined' &&
  'showPopover' in HTMLElement.prototype;

/**
 * Which side of its trigger the list opens on, chosen once at the open: above only when the room below is short of
 * what the list needs and the room above is larger, as a native select does. The engine's own `flip-block` fallback
 * chose wrong on a scrolled page in Chromium 159 and WebKit (Playwright, 2026-11-25: opened above a trigger with 384px
 * free below, on every open after the scroll was painted, under `top: anchor(bottom)` and `position-area` alike;
 * Firefox chose right), and an engine keeps a fallback it chose while it still fits. One rect read per open.
 */
const openSide = (menu: HTMLElement, trigger: Element | null): 'top' | 'bottom' => {
  if (!trigger) return 'bottom';
  const { top, bottom } = trigger.getBoundingClientRect();
  const list = menu.querySelector('[part="list"]');
  /** What the list needs: the menu as laid out below, plus whatever of its list is scrolled out of sight there. */
  const need = menu.offsetHeight + (list ? list.scrollHeight - list.clientHeight : 0) + 8;
  const below = (menu.ownerDocument.defaultView ?? globalThis).innerHeight - bottom;
  return below < need && top > below ? 'top' : 'bottom';
};

/**
 * Scrolls the list just enough to show `row`, and nothing else. `scrollIntoView({ block: 'nearest' })` scrolls every
 * ancestor, the page included: opening a select with a value scrolled the page to the bottom (Brian, 2026-11-25,
 * Chromium), because at the open the list's first layout can sit far from where it ends up. The gap between the two
 * rects is the same wherever the list sits.
 *
 * WebKit truncates a fractional scrollTop and Chromium rounds it to a pixel of the display, so a scroll by the exact gap
 * left the row cut by up to a pixel, at the bottom edge on both and at the top edge on Chromium. The position is read
 * back, and one more pixel taken where it fell short: rounding the gap up instead still cut rows where the display's
 * scale is 125, 150, 175 or 250% (Chromium 159). A shortfall of a pixel or more is not a rounding (a page's smooth
 * scroll has not started), and is left alone.
 */
const reveal = (row: Element | null): void => {
  const list = row?.closest('[part="list"]');
  if (!row || !list) return;
  const r = row.getBoundingClientRect();
  const l = list.getBoundingClientRect();
  const by = r.top < l.top ? r.top - l.top : r.bottom > l.bottom ? r.bottom - l.bottom : 0;
  if (by === 0) return;
  const to = list.scrollTop + by;
  list.scrollTop = to;
  const short = (to - list.scrollTop) * Math.sign(by);
  if (short > 0.02 && short < 1) list.scrollTop += Math.sign(by);
};

/** Scroll anywhere (an element's scroll reaches a capturing window listener) and resize, never blocking a scroll. */
const VIEWPORT = { capture: true, passive: true } as const;

/** Stops following the viewport: on close and on disconnect. */
const unfollow = (entry: Internal): void => {
  if (!entry.follow) return;
  entry.view.removeEventListener('scroll', entry.follow, VIEWPORT);
  entry.view.removeEventListener('resize', entry.follow, VIEWPORT);
  entry.view.cancelAnimationFrame(entry.frame);
  entry.frame = 0;
};

const INTERNAL = new WeakMap<VeraSelect, Internal>();

/** Lazily created: a property setter may run after upgrade but before connectedCallback. */
const internal = (element: VeraSelect): Internal => {
  let entry = INTERNAL.get(element);
  if (!entry) {
    let internals: ElementInternals | undefined;
    try {
      internals = element.attachInternals?.();
    } catch {
      /* no form association on this engine — the component still works, forms just cannot see it */
    }
    entry = {
      select: null,
      trigger: null,
      uid: nextId('vs'),
      pending: { options: [], value: [] },
      internals,
      host: createStore({ attrs: {} as Record<string, string | null>, formDisabled: false }),
      timer: undefined,
      htmlSourced: false,
      watch: undefined,
      seeding: false,
      slottedTrigger: false,
      awaiting: false,
      hideTimer: undefined,
      saidDebounce: false,
      view: globalThis as Window & typeof globalThis,
      follow: undefined,
      standIn: undefined,
      frame: 0,
      defaults: [],
      given: [],
      blank: false,
    };
    INTERNAL.set(element, entry);
  }
  return entry;
};

/**
 * The three labels with the most letters: `sizing="options"` makes the trigger as wide as the widest of them. Three, since the one with the most
 * letters need not be the widest; all of them would be laid out for each select.
 */
const longest = (entry: Internal, options: SelectOption[]): string => {
  if (entry.sized?.of !== options)
    entry.sized = {
      of: options,
      labels: options
        /** The page's own objects: one with no label is drawn with none, and a number as its digits. */
        .map(({ label }) => `${label ?? ''}`)
        .sort((a, b) => b.length - a.length)
        .slice(0, 3)
        .join('\n'),
    };
  return entry.sized!.labels;
};
const isBlank = ({ value }: SelectOption): boolean => value === '';

/**
 * Resolve value entries to options: a string finds its option by value — first in the current
 * selection (keeping a cached label the options list no longer carries), then in the options —
 * and an unknown string becomes a placeholder whose label is itself, but for `''`, which is then
 * no option's: as in a native `<select>`, it is the option with that value or nothing. A full option passes
 * through, adopting its own label into the cache.
 */
const resolveSelection = (
  raw: (string | SelectOption)[],
  options: SelectOption[],
  current: SelectOption[]
): SelectOption[] => {
  /** First occurrence wins: selection identity is the value string, and a duplicate entry is
   *  ambiguity, not intent (measured: value = ['a','a','b'] doubled the selection). */
  const seen = new Set<string>();
  const resolved: SelectOption[] = [];
  for (const entry of raw) {
    if (entry === '' && !current.some(isBlank) && !options.some(isBlank)) continue;
    const option =
      typeof entry !== 'string'
        ? entry
        : (current.find((candidate) => candidate.value === entry) ??
          options.find((candidate) => candidate.value === entry) ?? { label: entry, value: entry });
    if (seen.has(option.value)) continue;
    seen.add(option.value);
    resolved.push(option);
  }
  return resolved;
};

/** Duplicate values make selection ambiguous by construction — say so, loudly, in development. */
const warnDuplicates = (options: SelectOption[]) => {
  if (!__DEV__) return;
  const seen = new Set<string>();
  for (const option of options) {
    if (seen.has(option.value))
      console.warn(diagnostic('select', '<vera-select>', 'select-duplicate', __DEV__ && PROSE['select-duplicate'](JSON.stringify(option.value))));
    seen.add(option.value);
  }
};

/**
 * Custom states — `:state(open)`, `:state(empty)`, `:state(loading)` — the host-level styling
 * hooks the platform grew for exactly this (ElementInternals.states), composing with Tailwind's
 * variant syntax and needing zero attributes. Guarded: engines without CustomStateSet simply
 * skip them; data-state on the parts remains the universal spelling.
 */
const syncStates = (element: VeraSelect) => {
  const entry = internal(element);
  const states = entry.internals?.states as Set<string> | undefined;
  if (!states) return;
  const put = (name: string, on: boolean) => (on ? states.add(name) : states.delete(name));
  put('open', entry.select?.state.open === true);
  put('empty', (entry.select?.state.value.length ?? 0) === 0);
  put('loading', element.hasAttribute('loading'));
};

/**
 * `multi` first, because `value` is bounded by it: re-routed after `value`, a plural value set before
 * upgrade had already been cut to its first entry.
 *
 * Every accessor a template or a script can set before the element upgrades — `light`, read at
 * connect, most of all: left off this list, a TSX `<vera-select light>` rendered before the definition
 * loaded kept an inert `light` expando and took a shadow root anyway.
 */
const UPGRADED = ['multi', 'options', 'value', 'name', 'disabled', 'required', 'light', 'searchable', 'creatable', 'remote', 'loading', 'placeholder', 'sizing'];
/** Pre-upgrade property assignments land as own properties that shadow the accessors — re-route. */
const upgradeProperty = (element: HTMLElement, key: string) => {
  if (Object.hasOwn(element, key)) {
    const assigned = (element as unknown as Record<string, unknown>)[key];
    delete (element as unknown as Record<string, unknown>)[key];
    (element as unknown as Record<string, unknown>)[key] = assigned;
  }
};

const optionsOf = (element: VeraSelect): SelectOption[] => {
  const { select, pending } = internal(element);
  return select?.state.options ?? pending.options;
};
/** After new options: a `''` that waited for its option is chosen, and one that is chosen may be the first now, or no more. */
const blankAgain = (element: VeraSelect): void => {
  const { blank, select } = internal(element);
  const [chosen] = select?.state.value ?? [];
  if (chosen === undefined) {
    if (blank) element.value = '';
  } else if (isBlank(chosen)) reflectForm(element, select!.state.value);
};

/** Form participation, where the platform provides it. Multi submits repeated entries. */
const reflectForm = (element: VeraSelect, value: SelectOption[]) => {
  const { internals } = internal(element);
  if (!internals?.setFormValue) return;
  if (element.hasAttribute('multi')) {
    const name = element.getAttribute('name');
    if (name) {
      const data = new FormData();
      for (const option of value) data.append(name, option.value);
      internals.setFormValue(data, JSON.stringify(value.map((option) => option.value)));
    } else {
      /** An unnamed native control submits nothing; an empty-key FormData entry is not nothing. */
      internals.setFormValue(null, JSON.stringify(value.map((option) => option.value)));
    }
  } else {
    /** The second argument is explicit restore state — what formStateRestoreCallback receives. */
    internals.setFormValue(value[0]?.value ?? null, JSON.stringify(value.map((option) => option.value)));
  }
  if (internals.setValidity) {
    /** The anchor is what reportValidity() focuses and points the browser's bubble at. */
    const anchor =
      (((element as { _$r$?: ShadowRoot })._$r$ ?? element.shadowRoot ?? element).querySelector?.(
        '[part="trigger"]'
      ) as HTMLElement | null) ?? undefined;
    /** An empty first option is a native select's placeholder: choosing it is choosing nothing. */
    if (element.hasAttribute('required') && (value.length === 0 || (!element.hasAttribute('multi') && isBlank(value[0]) && optionsOf(element)[0]?.value === '')))
      internals.setValidity(
        { valueMissing: true },
        element.getAttribute('required-message') ?? 'Please select an option.',
        anchor
      );
    else internals.setValidity({});
  }
};

/**
 * The accessible name: the host's own `aria-labelledby` or `aria-label` wins (the steps every component shares); else the text of an
 * associated `<label>` (reachable only through internals), without the element's own text where it wraps it.
 */
const labelOf = (element: VeraSelect): string | null => {
  const { attrs } = internal(element).host;
  /** Both read in what decides, so a change to either names it again: a bare read is dropped from the production build. */
  const own = (attrs['aria-label'] ?? attrs['aria-labelledby'] ?? null) === null ? '' : ownLabel(element);
  if (own) return own;
  const label = internal(element).internals?.labels?.[0];
  /** Its own text, leaving out the element itself where the label wraps it: its shown value is no part of its name. */
  return label === undefined ? null : contentName(label, [element]) || null;
};

/**
 * The trigger's stamps, with what the host says about itself: that it is invalid, and what describes it. The ELEMENTS,
 * since an id in the page names nothing inside the shadow root; a reference, so a text that changes is read as it is (an
 * engine without element references gives `undefined`, and nothing is described there). In the bag only while the host has
 * them: a binding of their own wrote both on every select there is, most with neither.
 */
const withDescription = (element: VeraSelect, stamps: Record<string, unknown>): Record<string, unknown> => {
  const { attrs } = internal(element).host;
  if (attrs['aria-invalid'] != null) stamps['aria-invalid'] = attrs['aria-invalid'];
  if (attrs['aria-describedby'] != null) stamps['.ariaDescribedByElements'] = element.ariaDescribedByElements;
  return stamps;
};

/**
 * **A bubble's icon — the option's own, or a copy of it when it is a DOM node.** A template or a
 * string renders in two places at once, but a node is in one place only: rendered into the bubble it
 * would be pulled out of the open list (options written in markup, `slot="icon"`, are always nodes).
 * So a node gets a copy — made ONCE per source node and reused, because a fresh clone per render is a
 * new value every render and the renderer would replace the bubble's icon DOM each time. Recognized by
 * `nodeType`, never `instanceof Node`, which is the wrong question across windows.
 */
const pillCopies = new WeakMap<object, Node>();
const pillIcon = (icon: unknown): unknown => {
  if (typeof icon !== 'object' || icon === null || typeof (icon as Node).nodeType !== 'number') return icon;
  let copy = pillCopies.get(icon);
  if (copy === undefined) pillCopies.set(icon, (copy = (icon as Node).cloneNode(true)));
  return copy;
};

/**
 * **Two icons are the same icon when they are the same template with the same values**, so a JSX
 * `<Badge id={c.id} />` built again on every render still compares equal while nothing it shows has
 * changed. The strings are compared by CONTENT, not identity: the dropdown keeps its options in a
 * store, which hands a stored template's `strings` back through a proxy (measured: identity lost).
 */
const sameIcon = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  const x = a as { strings?: readonly string[]; values?: unknown[] } | null;
  const y = b as { strings?: readonly string[]; values?: unknown[] } | null;
  if (x?.strings === undefined || y?.strings === undefined || x.values!.length !== y.values!.length) return false;
  if (x.strings.length !== y.strings.length || x.strings.some((text, i) => text !== y.strings![i])) return false;
  return x.values!.every((value, i) => sameIcon(value, y.values![i]));
};
/**
 * **What an option shows, as plain values** — read through getters, so an option that is a class
 * instance compares like a literal. The dropdown holds the caller's own objects (a getter-backed
 * option, or a store's, keeps working exactly as given); a no-op set is detected against the SNAPSHOT
 * of the last set, not against those live objects: a caller mutating an option in place and assigning
 * the array again (`opts[0].label = 'x'; el.options = opts`) then differs from its snapshot and applies,
 * where comparing with the held object compared it with itself.
 */
type Shown = [unknown, unknown, unknown, unknown, unknown, unknown, unknown];
const shown = (option: SelectOption): Shown => [
  option.value, option.label, option.disabled, option.description, option.group, option.iconBefore, option.iconAfter,
];
const sameShown = (a: Shown[], b: Shown[] | undefined): boolean =>
  b !== undefined &&
  a.length === b.length &&
  a.every((row, i) => row.every((field, k) => (k < 5 ? field === b[i][k] : sameIcon(field, b[i][k]))));

/** `create`: the label typed, and the option that joins the list unless the event is canceled. */
export type SelectCreateDetail = { label: string; option: SelectOption };
/**
 * Whether a close gives the focus back to the trigger: from in the select, from nowhere (the body), and from a box around it, where WebKit on macOS puts it
 * for a press on a `<button>` of the page's. Anywhere else it stays: the user was there all along, or a listener of `change` or `toggle` has gone there.
 * A shadow root with the focus nowhere in it asks the same of its host, in the tree around that.
 */
const givesBack = (host: HTMLElement): boolean => {
  /** Taken out of the page by the listener it has just told: its root is an element then, which has no `activeElement`. */
  if (!host.isConnected) return false;
  for (let node: Element = host; ; ) {
    const root = node.getRootNode() as Document | ShadowRoot;
    const at = root.activeElement;
    if (at !== null) return at.contains(node) || (node === host && host.contains(at));
    if (!('host' in root)) return true;
    node = root.host;
  }
};

/**
 * A press on the words of a `<label>`: the engine clicks the host and, unlike a native select's, focuses nothing. A script's click focuses a native one
 * neither. With the focus in the select already it stays there: where the label is around the select, Firefox clicks the host after every press in it.
 */
const onLabelPress = (event: Event): void => {
  const host = event.currentTarget as HTMLElement;
  if (event.isTrusted && event.composedPath()[0] === host && !host.matches(':focus-within')) host.focus();
};

/** `filter`: the search line's text, after its debounce. */
export type SelectFilterDetail = { query: string };

export class VeraSelect extends HTMLElement {
  /**
   * Type-only: the events this element dispatches under a native name with its own shape, or under a name an app may well
   * use itself (`create`, `filter`), so a TSX `onChange` types `e.detail` and no global name is claimed. `declare` emits
   * nothing, so it costs no shipped byte, and it is optional because it is `undefined` at runtime; every other name keeps
   * the native event.
   */
  declare readonly '~events'?: {
    change: CustomEvent<{ value: string | string[]; selectedOptions: SelectOption[] }>;
    create: CustomEvent<SelectCreateDetail>;
    filter: CustomEvent<SelectFilterDetail>;
  };
  static styles = SELECT_SHEET;
  static formAssociated = true;
  static observedAttributes = [
    'multi',
    'placeholder',
    'sizing',
    'disabled',
    'searchable',
    'creatable',
    'remote',
    'loading',
    'required',
    'name',
    'required-message',
    'search-placeholder',
    'empty-message',
    'overflow-message',
    'results-message',
    /** The plural forms words() asks first: watched, so a change shows at once. */
    'results-message-zero',
    'results-message-one',
    'results-message-two',
    'results-message-few',
    'results-message-many',
    'results-message-other',
    'loading-message',
    'create-message',
    'remove-message',
    'clearable',
    'clear-message',
    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'aria-invalid',
  ];

  get options(): SelectOption[] {
    return [...optionsOf(this)];
  }
  set options(next: SelectOption[]) {
    const entry = internal(this);
    entry.htmlSourced = false; // property wins; the markup stops being the source
    entry.watch?.disconnect();
    const options = Array.isArray(next) ? [...next] : [];
    const snapshot = options.map(shown);
    /**
     * **Setting what it already shows does nothing.** A template sets `options` on every render —
     * the getter hands back a copy, so the renderer's `!==` never matches — and rebuilding the
     * options each time rewrote the dropdown's state for nothing. (Before core stopped tracking the
     * commit, that write also re-scheduled the parent: a template re-running every frame.)
     */
    /**
     * Skipped only when it matches BOTH the last set's snapshot (a mutated object re-assigned differs
     * there) and what the dropdown holds now (an option it created, or markup it re-parsed, differs
     * there — and a set then resets them, as it always did).
     */
    if (sameShown(snapshot, entry.shownOptions) && sameShown(snapshot, optionsOf(this).map(shown)))
      return;
    entry.shownOptions = snapshot;
    warnDuplicates(options);
    if (entry.select) {
      entry.select.setOptions(options);
      blankAgain(this);
    } else entry.pending.options = options;
  }

  /**
   * The value model (SELECT-V2 §2): mode-consistent STRINGS — a string in single mode ('' when
   * empty), a string[] in multi. `selectedOptions` carries the objects, exactly like native
   * <select>. Internally the controller keeps full options: that store IS the label cache, which
   * is how a remote-mode selection keeps its label after the option leaves the filtered list.
   * `''` is the option whose value it is, where there is one or once there is, and else nothing;
   * `null`, `undefined` and `[]` are always nothing.
   */
  get value(): string | string[] {
    /** Through selectedOptions, so the pre-connect pending world resolves identically (a getter
     *  blind to pending answered '' for a value just assigned - measured). */
    const selected = this.selectedOptions;
    return this.hasAttribute('multi') ? selected.map((option) => option.value) : (selected[0]?.value ?? '');
  }
  set value(next: string | string[] | SelectOption[] | null | undefined) {
    const entry = internal(this);
    const raw: (string | SelectOption)[] =
      next == null ? [] : Array.isArray(next) ? [...next] : [next];
    /** Single mode holds ONE: a multi-shaped array in single mode keeps its first entry, the
     *  same invariant every pick path already maintains. */
    const bounded = this.hasAttribute('multi') ? raw : raw.slice(0, 1);
    if (entry.select) {
      const resolved = resolveSelection(bounded, entry.select.state.options, entry.select.state.value);
      entry.blank = bounded[0] === '' && resolved.length === 0;
      /** Any write is a choice, an empty one too, but for a `''` that waits for options there are none of yet. */
      entry.seeding &&= entry.blank && !entry.select.state.options.length;
      /** The same selection, in the same order, is no change — see `set options`. */
      const current = entry.select.state.value;
      const labels = resolved.map((option) => `${option.value}\u0000${option.label}`);
      /**
       * Labels too — a full option for a value already held carries its label into the cache — and,
       * as for `options`, against both what it holds now (a controlled re-render reverting a user's
       * pick must apply) and the last set's snapshot (the same object re-assigned with a new label).
       */
      if (
        resolved.length === current.length &&
        resolved.every((option, i) => option.value === current[i].value && option.label === current[i].label) &&
        entry.shownValue !== undefined &&
        labels.length === entry.shownValue.length &&
        labels.every((label, i) => label === entry.shownValue![i])
      )
        return;
      entry.shownValue = labels;
      entry.select.state.value = resolved;
      entry.trigger?.sync();
      reflectForm(this, entry.select.state.value);
      syncStates(this);
    } else {
      entry.pending.value = bounded;
    }
  }

  /** The selection as full options — native <select>.selectedOptions, same name, same idea. */
  get selectedOptions(): SelectOption[] {
    const { select, pending } = internal(this);
    if (select) return [...select.state.value];
    return resolveSelection(pending.value, pending.options, []);
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null) {
    const entry = internal(this);
    entry.host.attrs = { ...entry.host.attrs, [name]: value };
    if (name === 'loading') syncStates(this);
    /** A control disabled while its menu is open must not strand the menu (measured: it did). */
    if (name === 'disabled' && value !== null) entry.select?.close(false);
    /** Single holds ONE through every door: the setter bounds assignments, and this bounds the
     *  mode change itself — multi toggled off with a plural selection kept it (found by fuzz). */
    if (name === 'multi' && value === null && entry.select && entry.select.state.value.length > 1) {
      entry.select.state.value = entry.select.state.value.slice(0, 1);
      entry.trigger?.sync();
      reflectForm(this, entry.select.state.value);
      syncStates(this);
    }
    /**
     * The form reflection is a snapshot: a multi FormData bakes the name at set time, and
     * validity bakes required and its message — so renaming, or toggling required, must
     * re-reflect the current selection (measured: a renamed field submitted under the old name).
     */
    if ((name === 'name' || name === 'required' || name === 'required-message') && entry.select)
      reflectForm(this, entry.select.state.value);
  }

  formResetCallback() {
    /** Reset means DEFAULTS — what `selected` attributes declared, or the first value given — not emptiness. */
    const entry = internal(this);
    const { defaults, given, seeding } = entry;
    this.value = (defaults.length ? defaults : given) as SelectOption[];
    entry.seeding = seeding;
  }

  /** Fieldset-inherited and form-level disabling arrives here, not as an attribute. */
  formDisabledCallback(isDisabled: boolean) {
    const entry = internal(this);
    entry.host.formDisabled = isDisabled;
    if (isDisabled) entry.select?.close(false);
  }

  /** Session restore / bfcache hands back the state reflectForm stored (a JSON value list). */
  formStateRestoreCallback(restored: unknown) {
    if (typeof restored !== 'string') return;
    let values: string[];
    try {
      values = JSON.parse(restored) as string[];
    } catch {
      return;
    }
    if (!Array.isArray(values)) return;
    /** Hostile or corrupt restore state: only strings are selection identities. */
    this.value = values.filter((entry): entry is string => typeof entry === 'string');
  }

  /** Native-control validity surface, proxied from internals — element.validity, like an input. */
  get validity(): ValidityState | undefined {
    return internal(this).internals?.validity;
  }
  get validationMessage(): string {
    return internal(this).internals?.validationMessage ?? '';
  }
  get willValidate(): boolean {
    return internal(this).internals?.willValidate ?? false;
  }
  checkValidity(): boolean {
    return internal(this).internals?.checkValidity?.() ?? true;
  }
  reportValidity(): boolean {
    return internal(this).internals?.reportValidity?.() ?? true;
  }

  /**
   * The native form-control IDL reflections. Every one of these exists on a real <select>, and
   * their absence is a SILENT failure: `element.disabled = true` lands as an inert expando and
   * nothing anywhere reports it. Form libraries and a11y tooling read `.labels`/`.form`/`.name`;
   * ports from native set the booleans. Attributes stay the source of truth - the setters
   * reflect, exactly as the platform's own controls do.
   */
  get name(): string {
    return this.getAttribute('name') ?? '';
  }
  set name(next: string) {
    this.setAttribute('name', next);
  }
  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }
  set disabled(next: boolean) {
    this.toggleAttribute('disabled', next === true);
  }
  get required(): boolean {
    return this.hasAttribute('required');
  }
  set required(next: boolean) {
    this.toggleAttribute('required', next === true);
  }
  get multi(): boolean {
    return this.hasAttribute('multi');
  }
  set multi(next: boolean) {
    this.toggleAttribute('multi', next === true);
  }
  /**
   * **Every one-word attribute is also a property**, because that is how JSX delivers it: on a
   * dash-named tag `@verajs/jsx` sets a bare prop as a PROPERTY, so `<vera-select light creatable
   * placeholder="Choose">` in TSX landed as three inert expandos — every dropdown took a shadow root
   * (and an app's Tailwind stopped reaching its icons), no "Create" row appeared, and the default
   * placeholder showed. Dash-named attributes (`search-placeholder`) cannot be properties and were
   * never affected. `light` is read when the element connects, so it has to be set before then — a
   * template's properties are.
   */
  get light(): boolean {
    return this.hasAttribute('light');
  }
  set light(next: boolean) {
    this.toggleAttribute('light', next === true);
  }
  get searchable(): boolean {
    return this.hasAttribute('searchable');
  }
  set searchable(next: boolean) {
    this.toggleAttribute('searchable', next === true);
  }
  get clearable(): boolean {
    return this.hasAttribute('clearable');
  }
  set clearable(next: boolean) {
    this.toggleAttribute('clearable', next === true);
  }
  get creatable(): boolean {
    return this.hasAttribute('creatable');
  }
  set creatable(next: boolean) {
    this.toggleAttribute('creatable', next === true);
  }
  get remote(): boolean {
    return this.hasAttribute('remote');
  }
  set remote(next: boolean) {
    this.toggleAttribute('remote', next === true);
  }
  get loading(): boolean {
    return this.hasAttribute('loading');
  }
  set loading(next: boolean) {
    this.toggleAttribute('loading', next === true);
  }
  get placeholder(): string {
    return this.getAttribute('placeholder') ?? '';
  }
  set placeholder(next: string | null | undefined) {
    if (next == null) this.removeAttribute('placeholder');
    else this.setAttribute('placeholder', String(next));
  }
  get sizing(): string {
    return this.getAttribute('sizing') ?? '';
  }
  set sizing(next: string | null | undefined) {
    if (next == null) this.removeAttribute('sizing');
    else this.setAttribute('sizing', String(next));
  }
  get labels(): NodeList | undefined {
    return internal(this).internals?.labels;
  }
  get form(): HTMLFormElement | null {
    return internal(this).internals?.form ?? null;
  }
  /** 'select-one' / 'select-multiple' - the native <select> vocabulary, so feature detection
   *  written against real selects keeps working. */
  get type(): string {
    return this.hasAttribute('multi') ? 'select-multiple' : 'select-one';
  }

  /**
   * Focus delegates to the effective trigger — slotted if supplied, ours otherwise — in both DOM
   * modes. Native controls focus their UI; without this, element.focus() was a no-op on an
   * unfocusable host. No engine calls it for a press on a <label>: `onLabelPress` does.
   */
  override focus(options?: FocusOptions) {
    const root = (this as { _$r$?: ShadowRoot })._$r$ ?? this.shadowRoot ?? this;
    const slottedTrigger = slotted(this, 'trigger').find((node) => node.nodeType === 1) as HTMLElement | undefined;
    const trigger = (slottedTrigger ?? root.querySelector?.('[part="trigger"]')) as HTMLElement | null;
    if (trigger) trigger.focus(options);
    else super.focus(options);
  }

  /** Programmatic control — the same paths every gesture uses, veto-able via beforetoggle. */
  open() {
    internal(this).select?.open();
  }
  close() {
    internal(this).select?.close(false);
  }

  connectedCallback() {
    for (const key of UPGRADED) upgradeProperty(this, key);
    const entry0 = internal(this);
    /**
     * **The DOM mode is decided once.** `light` is read at connect, and a later connect — the element
     * moved, or reordered in a keyed list — re-entered with whatever the attribute says now: flipped
     * to false after the first connect, it attached a shadow root with a second UI beside the light
     * one still in place.
     */
    const light = (entry0.light ??= this.hasAttribute('light'));
    /**
     * HTML seeds, property wins: light-DOM <option>/<optgroup>/<vera-option> children become the
     * option list only when no property has provided one. `selected` seeds both the value and the
     * reset defaults. Must run before init() — in light mode the first render consumes the
     * children (one-shot authoring, fine for documents; shadow mode keeps them live).
     */
    if (!entry0.select && !entry0.pending.options.length) {
      const parsed = parseLightOptions(this);
      /** With none yet they may still come, as a parser or a framework adds them. */
      entry0.htmlSourced = true;
      /** A `''` with no option of its own claims nothing here. */
      entry0.seeding = !resolveSelection(entry0.pending.value, parsed?.options ?? [], []).length;
      if (parsed) {
        entry0.pending.options = parsed.options;
        entry0.defaults = parsed.selected;
        if (parsed.selected.length && entry0.seeding) entry0.pending.value = [...parsed.selected];
        warnDuplicates(parsed.options);
        /**
         * Light mode renders into the element but does not clear it — the authored options would
         * remain as stray visible text beside the real UI. Consume them explicitly: light-mode
         * HTML authoring is one-shot by construction, so those nodes are ours from here.
         *
         * **Only the ones this parse claimed.** Clearing the host wholesale took everything else
         * the user put there with it — a slotted trigger most of all — so authored options plus a
         * slotted trigger worked in shadow mode and silently lost the trigger in light. Measured on
         * identical markup in both modes, which is the comparison that makes it obvious.
         */
        if (light) for (const node of parsed.consumed) node.remove();
      }
    }
    init({ host: this, shadow: light ? false : 'open' }, () => {
      const root = (this as { _$r$?: ShadowRoot })._$r$ ?? this.shadowRoot ?? this;
      const entry = internal(this);
      const view = (entry.view = (this.ownerDocument.defaultView ?? globalThis) as Window & typeof globalThis);
      /**
       * Everything seed-shaped below runs only on the controller's FIRST creation. A reconnect
       * re-enters this callback with live state, and re-seeding from pending (long since consumed)
       * wiped options and value to empty, while re-reading the value attribute clobbered a live
       * selection - all three measured before this guard existed.
       */
      const created = !entry.select;

      const attrs = () => entry.host.attrs;
      /** The search line exists for explicit searchers; `creatable` and `remote` both need it. */
      const searchable = () => attrs()['searchable'] != null || attrs()['creatable'] != null || attrs()['remote'] != null;
      /** The search line, the page's or ours; null with none. */
      const searchLine = () =>
        (slotted(this, 'search').find((node) => node.nodeType === 1) as HTMLElement | undefined) ??
        (searchable() ? (root.querySelector?.('[part="search"]') as HTMLElement | null) : null);

      /** ToggleEvent where the platform has it (the popover/details vocabulary); a shaped CustomEvent elsewhere. */
      const toggleEvent = (type: string, oldState: string, newState: string, cancelable: boolean) =>
        typeof view.ToggleEvent !== 'undefined'
          ? new view.ToggleEvent(type, { oldState, newState, cancelable, bubbles: false })
          : new view.CustomEvent(type, { detail: { oldState, newState }, cancelable });

      const multi = () => this.hasAttribute('multi');
      const disabled = () => this.hasAttribute('disabled') || entry.host.formDisabled;
      const select = (entry.select ??= selectable(this, {
        multi,
        disabled,
        creatable: () => this.hasAttribute('creatable'),
        remote: () => this.hasAttribute('remote'),
        /** Synchronous, at every write that changes what a trigger shows: a slotted trigger is current in the same task. */
        changed: () => entry.trigger?.sync(),
        focusTrigger: () => {
          if (/*@__NOINLINE__*/ givesBack(this)) entry.trigger?.focus();
        },
        canToggle: (next) =>
          this.dispatchEvent(toggleEvent('beforetoggle', next === 'open' ? 'closed' : 'open', next, true)),
        onToggle: (next) => {
          syncStates(this);
          /**
           * The anchor tier promotes the menu to the top layer. Open: show, then the transition
           * plays from @starting-style. Close: the data-state transition plays while still
           * popover-open; the popover hides after it settles (a fixed timer — transitionend never
           * fires under reduced motion). A reopen inside the window cancels the pending hide.
           */
          const menu = root.querySelector?.('[part="menu"]') as
            | (HTMLElement & { showPopover?: () => void; hidePopover?: () => void })
            | null;
          if (ANCHOR_TIER && !entry.slottedTrigger && menu?.hasAttribute('popover')) {
            view.clearTimeout(entry.hideTimer);
            try {
              if (next === 'open') {
                menu.removeAttribute('data-side');
                /** In the trigger: a node added to a light host would be taken for slot content. */
                const trigger = root.querySelector?.('[part="trigger"]') as HTMLElement | null;
                if (entry.standIn !== undefined && (entry.standIn.popup !== menu || entry.standIn.trigger !== trigger)) {
                  entry.standIn.release();
                  entry.standIn = undefined;
                }
                if (trigger !== null)
                  (entry.standIn ??= /*@__NOINLINE__*/ createStandIn({
                    popup: menu,
                    trigger,
                    parent: trigger,
                    name: `--_vera-anchor-${entry.uid}`,
                    use: (name) => menu.style.setProperty('position-anchor', name),
                    part: 'point',
                  })).over();
                menu.showPopover?.();
                menu.setAttribute('data-side', openSide(menu, root.querySelector?.('[part="trigger"]') ?? null));
                /**
                 * While open, a scroll or resize that leaves the list short of room on its side moves it to the other
                 * side (Brian, 2026-11-25: "above or below depending on where it goes off screen"); read once a frame.
                 */
                entry.follow ??= () => {
                  if (entry.frame) return;
                  entry.frame = view.requestAnimationFrame(() => {
                    entry.frame = 0;
                    const open = root.querySelector?.('[part="menu"]') as HTMLElement | null;
                    if (open?.matches(':popover-open'))
                      open.setAttribute('data-side', openSide(open, root.querySelector?.('[part="trigger"]') ?? null));
                  });
                };
                view.addEventListener('scroll', entry.follow, VIEWPORT);
                view.addEventListener('resize', entry.follow, VIEWPORT);
              } else {
                unfollow(entry);
                entry.hideTimer = view.setTimeout(() => {
                  try {
                    menu.hidePopover?.();
                    entry.standIn?.closed();
                  } catch {
                    /* detached or already hidden - the UA force-hid it */
                  }
                }, 180);
              }
            } catch {
              /* already in the requested state — nothing to do */
            }
          }
          this.dispatchEvent(toggleEvent('toggle', next === 'open' ? 'closed' : 'open', next, false));
        },
        onChange: (selectedOptions) => {
          entry.blank = entry.seeding = false;
          reflectForm(this, selectedOptions);
          syncStates(this);
          /** input then change, the platform's order; input carries no detail and is composed, change is not, exactly like native. */
          this.dispatchEvent(new view.Event('input', { bubbles: true, composed: true }));
          this.dispatchEvent(
            new view.CustomEvent('change', {
              detail: { value: this.value, selectedOptions: [...selectedOptions] },
              bubbles: true,
            })
          );
        },
        onCreate: (label) => {
          const detail: SelectCreateDetail = { label, option: { label, value: label } };
          /** Cancelable: a host may claim creation (async ids, dedup). Uncanceled, the option joins. */
          if (!this.dispatchEvent(new view.CustomEvent('create', { detail, bubbles: true, composed: true, cancelable: true })))
            return;
          select.setOptions([...select.state.options, detail.option]);
          select.state.search = '';
          select.pick(detail.option);
        },
        onSearch: (query) => {
          /** The remote seam: a debounced `filter` event — the host fetches and sets `.options`. */
          view.clearTimeout(entry.timer);
          const asked = this.getAttribute('debounce');
          const fallback = this.hasAttribute('remote') ? 250 : 0;
          const whole = asked !== null && /^\s*\d+\s*$/.test(asked);
          if (__DEV__ && asked !== null && !whole && !entry.saidDebounce && (entry.saidDebounce = true))
            console.warn(diagnostic('select', `<${this.localName}>`, 'select-bad-debounce', __DEV__ && PROSE['select-bad-debounce'](asked, String(fallback))));
          const wait = whole ? Number(asked) : fallback;
          entry.timer = view.setTimeout(() => {
            this.dispatchEvent(new view.CustomEvent('filter', { detail: { query } satisfies SelectFilterDetail, bubbles: true, composed: true }));
          }, wait);
        },
      }));
      if (created) {
        this.addEventListener('click', onLabelPress);
        select.setOptions(entry.pending.options);
        entry.pending.options = [];
        /**
         * The value attribute is single-mode initial value, native-input style: it applies only
         * when nothing else (property, selected markup) claimed the selection. What is chosen now, by
         * either, is the reset default where the markup declared none; a later write is not, as in a native select.
         */
        const valueAttribute = this.getAttribute('value');
        if (valueAttribute !== null && !entry.pending.value.length && !entry.defaults.length) entry.pending.value = [valueAttribute];
        if (!entry.defaults.length) entry.given = entry.pending.value.map((asked) => select.state.options.find((option) => option.value === asked) ?? asked);
        select.state.value = resolveSelection(entry.pending.value, select.state.options, select.state.value);
        entry.blank = entry.pending.value[0] === '' && select.state.value.length === 0;
        entry.pending.value = [];
        reflectForm(this, select.state.value);
      }
      syncStates(this);

      /**
       * Markup stays live in shadow mode — but the observer exists ONLY for a select whose options are in the markup, or
       * that has none yet: one given them by property first (the common JS path) pays zero observer. A later
       * property assignment lets it go, and so does a disconnect, through the _$c$ contract.
       *
       * Light mode reads its markup once: it takes out the options it reads, and one taken out while the parser is still in
       * it (a group half read) loses the rest. Development says so when options come later.
       */
      if (entry.htmlSourced && typeof view.MutationObserver !== 'undefined' && !light) {
        const read = () => {
          const parsed = parseLightOptions(this);
          if (!parsed) return;
          const { seeding } = entry;
          const { options } = parsed;
          entry.defaults = parsed.selected;
          warnDuplicates(options);
          select.setOptions(options);
          if (seeding && entry.defaults.length && !(entry.blank && options.some(isBlank))) {
            this.value = entry.defaults;
            entry.seeding = seeding;
          } else {
            blankAgain(this);
            /** That one still waits: it was asked again, not chosen. */
            entry.seeding ||= seeding && entry.blank;
          }
        };
        /** Put back in the page, still without any: what came while it was out was seen by nobody. */
        if (!created && !select.state.options.length) read();
        const observer = (entry.watch = new view.MutationObserver(read));
        /**
         * **Only the attributes a parse actually reads.** `attributes: true` watched the whole host
         * subtree — which includes the ARIA this component stamps onto a SLOTTED trigger. Stamping
         * woke the observer, the observer re-parsed and re-seeded, re-seeding re-rendered, the render
         * stamped again: an infinite synchronous loop inside one frame, so the page never painted
         * again.
         *
         * It needed all three of authored options, a `selected` among them, and a slotted trigger —
         * each supported, each harmless alone, and the default shadow mode. Without `selected` the
         * re-parse settled on an equal value and stopped; with it, every pass wrote fresh defaults.
         *
         * These are exactly the attributes `parse-options.ts` reads. A filter is the fix rather than
         * an equality check on the result, because the loop should not start: nothing the component
         * writes to its own assigned nodes is a reason to re-read the author's options.
         */
        observer.observe(this, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['selected', 'value', 'label', 'disabled', 'data-group', 'data-description', 'slot'],
        });
        ((this as { _$c$?: Set<() => void> })._$c$ ??= new Set()).add(() => observer.disconnect());
      }
      if (__DEV__ && light && entry.htmlSourced && typeof view.MutationObserver !== 'undefined') {
        const observer = (entry.watch = new view.MutationObserver(() => {
          if (![...this.children].some(({ localName }) => /^(option|optgroup|vera-option)$/.test(localName))) return;
          observer.disconnect();
          console.warn(diagnostic('select', `<${this.localName}>`, 'select-light-late', __DEV__ && PROSE['select-light-late']()));
        }));
        observer.observe(this, { childList: true });
        ((this as { _$c$?: Set<() => void> })._$c$ ??= new Set()).add(() => observer.disconnect());
      }
      /** Core's cleanup set exists once anything registers a cleanup — added to through `??=`. */
      ((this as { _$c$?: Set<() => void> })._$c$ ??= new Set()).add(() => {
        entry.view.clearTimeout(entry.hideTimer);
        entry.view.clearTimeout(entry.timer); // the filter debounce must not fire on a detached element
        unfollow(entry); // a detached open list stops listening to the page
        entry.standIn?.release();
        entry.standIn = undefined;
      });
      if (entry.trigger === null) {
        const made = (entry.trigger = /*@__NOINLINE__*/ createTrigger(select, {
          ids: () => `${entry.uid}-`,
          multi,
          disabled,
          clearable: () => this.hasAttribute('clearable'),
          search: searchLine,
          awaiting: () => entry.awaiting,
        }));
        /**
         * Registered once, before the host's `render()` (hooks registered after it are ignored): the reads inside `sync`
         * (open, value) subscribe it, so a write that bypasses `changed` (a value set on the store) still restamps
         * assigned nodes.
         */
        effect(made.sync, { owner: this });
      }
      const trigger = entry.trigger;
      const { state, handlers } = select;

      /** Slotted nodes to the controller — plus our own trigger, so close-with-refocus can land.
       *  `slotted()` answers in BOTH modes: shadow via native assignment, light via the wired slots
       *  module's capture map — so this one code path serves every corner. */
      const refresh = () => {
        const assignedTo = (name: string) => slotted(this, name).find((node) => node.nodeType === 1) as Element | undefined;
        const slottedTrigger = assignedTo('trigger');
        entry.slottedTrigger = slottedTrigger !== undefined;
        /**
         * A `[slot="value"]` may sit INSIDE a slotted trigger rather than as a direct host child —
         * the natural authoring shape (`<button slot="trigger"><span slot="value">`). Slot
         * assignment only reaches direct children, so the shadow `<slot name="value">` never gets
         * it; find it in the slotted trigger's subtree so its data-label is still stamped (the demo
         * card renders its label from exactly this, and it silently never updated — measured).
         */
        const slottedValue =
          assignedTo('value') ?? (slottedTrigger?.querySelector?.('[slot="value"]') as Element | undefined) ?? undefined;
        trigger.attach({
          trigger: slottedTrigger,
          value: slottedValue,
          search: assignedTo('search'),
          fallbackTrigger: root.querySelector?.('[part="trigger"]') ?? undefined,
        });
      };

      /**
       * One guaranteed wiring pass after the first render, in BOTH modes.
       *
       * The `@slotchange` bindings below now cover every mode — light-DOM slots dispatch it on the
       * slot element exactly as the platform does — but `slotchange` only ever fires for a slot that
       * HAS an assignment, in a shadow root as much as here. A component given nothing to slot would
       * otherwise never wire at all, so this runs once regardless. Idempotent: `refresh` is
       * re-entrant by design and re-attach is guarded.
       */
      effect(() => refresh(), { owner: this });

      /**
       * The search line takes focus when the menu opens. Registered before render(), like every
       * hook — which is exactly why the focus itself is DEFERRED a frame: this effect runs in the
       * flush that opens the menu, before the template commits data-state="open", so the input is
       * still under the closed state's visibility:hidden and a real engine REFUSES the focus.
       * jsdom focuses anything, so only a browser shows it; found by typing into the creatable
       * demo card and watching every keystroke land on the trigger's typeahead instead.
       * A letter typed before that frame takes the focus there itself (`awaiting`).
       */
      effect(() => {
        entry.awaiting = state.open;
        if (!state.open) return;
        view.requestAnimationFrame(() => {
          entry.awaiting = false;
          if (!state.open || !this.isConnected) return;
          /** No scroll: at the open the list may not be placed yet, and focusing into it scrolled the page there. */
          searchLine()?.focus?.({ preventScroll: true });
        });
      }, { owner: this });

      /**
       * Keyboard travel, and the open, keep the active row visible: inside the list only, never the page. A long list's
       * window places the open a frame or more later; where the list is after the open's own reveal (or with none to make)
       * is read for it once, at the open, so a scroll the reader makes in between is told from the open's own (window.ts).
       * Not again as the active row moves: a row the pointer or a key makes active after the reader scrolled would read the
       * reader's place as the open's. A key's reveal before that settle moves the list from the read, so the list stays
       * where the reveal put it, as it should. A list not drawn yet reads 0: it is drawn at its top, so an open read before
       * it exists still matches the list nobody scrolled (-1 would drop the place of every such open).
       */
      let opened = false;
      /** The active row this effect last revealed: a Home or End that leaves it there changes no state (`afterKey`). */
      let seen = -1;
      effect(() => {
        if (!state.open) return void (opened = false);
        seen = state.active;
        if (state.active >= 0) /*@__NOINLINE__*/ reveal(root.querySelector?.('[part="option"][data-active]') ?? null);
        if (!opened && entry.mark !== undefined) entry.mark.$at = root.querySelector?.<HTMLElement>('[part="list"]')?.scrollTop ?? 0;
        opened = true;
      }, { owner: this });

      const isDisabled = () => attrs()['disabled'] != null || entry.host.formDisabled;

      /** A key on a button inside the trigger is that button's; Tab still closes an open list on its way out. */
      const onTriggerKeydown = (event: KeyboardEvent) => {
        if (event.key === 'Tab' || !(event.target as Element).closest?.('[part="pill-remove"],[part="clear"]')) trigger.onTriggerKeydown(event);
      };

      /**
       * Home and End show the first and last row even when it is already the active one (Brian, 2026-12-12): scrolled to
       * the end with nothing chosen, Home left the list at the end, since setting the active row to the one it was is no
       * change and the reveal above never ran. Read after the key's own handler (the trigger's slot, a slotted trigger's
       * key included, and the menu); a key that moved the row is the effect's to reveal.
       */
      const afterKey = (event: KeyboardEvent) => {
        if ((event.key === 'Home' || event.key === 'End') && event.defaultPrevented && state.open && state.active >= 0 && state.active === seen)
          /*@__NOINLINE__*/ reveal(root.querySelector?.('[part="option"][data-active]') ?? null);
      };
      const onMenuKeydown = (event: KeyboardEvent) => {
        handlers.onMenuKeydown(event);
        afterKey(event);
      };

      /** A pill by its own button: the button goes with it, so focus it had goes to the next one's, else the one before, else the trigger. */
      const removePill = (event: Event, option: SelectOption) => {
        event.stopPropagation();
        const button = event.currentTarget as HTMLElement;
        if (!isDisabled() && (button.getRootNode() as Document | ShadowRoot).activeElement === button) {
          const pill = button.parentElement;
          const other = (pill?.nextElementSibling ?? pill?.previousElementSibling)?.querySelector<HTMLElement>('[part="pill-remove"]');
          (other ?? button.closest<HTMLElement>('[part="trigger"]'))?.focus();
        }
        select.pick(option);
      };

      /** One option row. Icons are aria-hidden by contract — the label always says the whole thing. */
      const row = (option: SelectOption, index: number, active: number) => keyed(option.value, html`
      <div
        id=${`${entry.uid}-opt-${index}`}
        part="option"
        role="option"
        data-index=${index}
        ?data-active=${index === active}
        aria-selected=${String(select.chosen(option))}
        aria-disabled=${String(option.disabled === true)}
      >
        ${option.iconBefore != null ? html`<span part="option-icon" aria-hidden="true">${option.iconBefore}</span>` : null}
        <span part="option-label">
          ${option.label}${option.description ? html`<span part="option-description">${option.description}</span>` : null}
        </span>
        ${option.iconAfter != null ? html`<span part="option-icon" aria-hidden="true">${option.iconAfter}</span>` : null}
      </div>
    `);

      return () => {
        const rows = select.matches();
        const creating = select.createLabel();
        const count = rows.length + (creating ? 1 : 0);
        const active = Math.min(state.active, Math.max(count - 1, 0));
        const activeId =
          count === 0 || active < 0
            ? null
            : `${entry.uid}-opt-${active === rows.length ? 'create' : active}`;
        const labels = state.value.map((option) => option.label).join(', ');
        /**
         * The value span must stay WHITESPACE-TIGHT in the template: static text nodes inside it —
         * even pure indentation — defeat :empty, and :empty is what the placeholder's ::before
         * hangs on. A multi-line span here erased every placeholder on the page (found by Brian's
         * screenshot; engines do not ship Selectors 4's whitespace-tolerant :empty).
         */
        const valueContent =
          attrs()['multi'] != null
            ? state.value.map(
                (option) => keyed(option.value, html`
                <span part="pill">
                  ${option.iconBefore != null ? html`<span part="pill-icon" aria-hidden="true">${pillIcon(option.iconBefore)}</span>` : null}
                  ${option.label}
                  ${isDisabled()
                    ? null
                    : html`<button
                        part="pill-remove"
                        type="button"
                        aria-label=${(words(this, 'remove-message', 'Remove {label}', { label: option.label }))}
                        @click=${(event: Event) => /*@__NOINLINE__*/ removePill(event, option)}
                      >
                        ✕
                      </button>`}
                </span>
              `)
              )
            : labels;
        /**
         * **`clearable`: back to nothing chosen** — shown only while something is (single mode: the one choice; multi: all
         * of them), and never on a disabled select. Named for the FIELD ("Clear Tone"), as the pills are named for their
         * option; `clear-message` rewords it. Clearing fires `input` then `change` with an empty value, as removing the
         * last pill does.
         */
        const label = labelOf(this);
        const sized = attrs()['sizing'] === 'options' && attrs()['multi'] == null;
        const clears = state.value.length > 0 && !isDisabled();
        /** A sized select keeps its place while there is nothing to clear, or the first choice would widen it. */
        const clearControl =
          attrs()['clearable'] != null && (clears || sized)
            ? html`<button
              part="clear"
              type="button"
              style=${clears ? null : 'visibility: hidden'}
              aria-label=${(words(this, 'clear-message', label === null ? 'Clear selection' : 'Clear {label}', { label: label ?? '' }))}
              @click=${(event: Event) => {
                event.stopPropagation();
                select.clear();
              }}
            >
              ✕
            </button>`
            : null;
        const loading = attrs()['loading'] != null;
        const overflow = attrs()['overflow-message'] ?? null;
        /**
         * The path is the whole count's: the window loads as the options pass LONG, open or not. `tick` is read before the
         * window is there, so the draw that follows its load is this one's. Until it is there (one promise, even when its file
         * is already loaded) only the first rows are drawn: drawing all of them first cost a 1,500-option select its whole
         * list once, 7.7 s of a jsdom frame. Where it cannot load, the list is drawn whole. The active row is drawn too, so
         * `aria-activedescendant` names a node: an open on a font chosen far down is a font picker's common case.
         */
        const long = state.options.length > LONG;
        if (long) /*@__NOINLINE__*/ longList(entry, this, state.open ? root : null);
        const waiting = long && entry.win === null;
        /**
         * Consecutive options sharing a `group` render inside one labeled role="group" — a real
         * group (never a heading faked as an option), invisible to the keyboard model because rows
         * keep their flat data-index and ids. The visible heading is aria-hidden; the group's
         * aria-label is what announces.
         */
        const segments: Segment[] = [];
        (waiting ? rows.slice(0, WAITING) : rows).forEach((option, index) => {
          const group = option.group ?? null;
          const last = segments[segments.length - 1];
          if (last && last.group === group) last.rows.push({ option, index });
          else segments.push({ group, rows: [{ option, index }] });
        });
        if (waiting && active >= WAITING && active < rows.length) segments.push({ group: rows[active].group ?? null, rows: [{ option: rows[active], index: active }] });
        const win = long && entry.tick !== undefined && entry.tick.frame >= 0 ? entry.win : null;
        const span = win ? win.view(rows, active, state.open, root) : null;
        const loadingMessage = attrs()['loading-message'] ?? 'Loading…';
        const placeholder = attrs()['placeholder'] ?? 'Select…';
        const status = !state.open
          ? ''
          : loading
            ? loadingMessage
            : searchable()
              ? (words(this, 'results-message', ['{count} option', '{count} options'], { count }))
              : '';
        return html`
        <slot name="trigger" @slotchange=${refresh} @keydown=${afterKey}>
          <div
            part="trigger"
            role="combobox"
            aria-haspopup="listbox"
            aria-controls=${`${entry.uid}-listbox`}
            tabindex=${isDisabled() ? '-1' : '0'}
            aria-label=${labelOf(this)}
            aria-required=${attrs()['required'] != null ? 'true' : null}
            aria-activedescendant=${state.open ? activeId : null}
            style=${ANCHOR_TIER ? `anchor-name: --_vera-anchor-${entry.uid}` : null}
            ${spread(/*@__NOINLINE__*/ withDescription(this, trigger.triggerStamps()))}
            @click=${trigger.onTriggerClick}
            @keydown=${onTriggerKeydown}
          >
            <slot name="value" @slotchange=${refresh}
              ><span part="value" data-placeholder=${placeholder} data-longest=${sized ? `${longest(entry, state.options)}\n${placeholder}` : null}>${valueContent}</span></slot
            >
            ${clearControl}
          </div>
        </slot>
        <div
          part="menu"
          popover=${ANCHOR_TIER && !entry.slottedTrigger ? 'manual' : null}
          style=${ANCHOR_TIER && !entry.slottedTrigger ? `position-anchor: --_vera-anchor-${entry.uid}` : null}
          data-state=${state.open ? 'open' : 'closed'}
          @keydown=${onMenuKeydown}
          @input=${handlers.onSearchInput}
        >
          <slot name="search" @slotchange=${refresh}>${searchable()
            ? html`<input
              part="search"
              type="text"
              placeholder=${attrs()['search-placeholder'] ?? 'Search…'}
              aria-label=${attrs()['search-placeholder'] ?? 'Search…'}
              autocomplete="off"
              ${spread(trigger.searchStamps(state.open ? activeId : null))}
              .value=${state.search}
            />`
            : null}</slot>
          <div
            id=${`${entry.uid}-listbox`}
            part="list"
            role="listbox"
            tabindex="-1"
            aria-busy=${String(loading)}
            aria-label=${labelOf(this)}
            aria-multiselectable=${String(attrs()['multi'] != null)}
            @click=${handlers.onListClick}
            @pointermove=${handlers.onListHover}
            @pointerleave=${handlers.onListLeave}
          >
            ${span && win ? win.draw(segments, span, active, entry.uid, select.chosen) : segments.map((segment) =>
              segment.group === null
                ? segment.rows.map((entry) => row(entry.option, entry.index, active))
                : html`
                    <div part="group" role="group" aria-label=${segment.group}>
                      <span part="group-label" aria-hidden="true">${segment.group}</span>
                      ${segment.rows.map((entry) => row(entry.option, entry.index, active))}
                    </div>
                  `
            )}
            ${creating
              ? html`
                  <div
                    id=${`${entry.uid}-opt-create`}
                    part="option"
                    role="option"
                    data-index=${rows.length}
                    data-create
                    ?data-active=${active === rows.length}
                    aria-selected="false"
                  >
                    ${(words(this, 'create-message', 'Create “{label}”', { label: creating }))}
                  </div>
                `
              : null}
          </div>
          <span part="status" role="status">${status}</span>
          <slot name="empty">
            <p part="empty" data-state=${count > 0 ? 'hidden' : 'visible'}>
              ${loading ? loadingMessage : (attrs()['empty-message'] ?? 'No options')}
            </p>
          </slot>
          <p part="overflow" data-state=${overflow ? 'visible' : 'hidden'}>${overflow ?? ''}</p>
        </div>
      `;
      };
    });
  }
}
