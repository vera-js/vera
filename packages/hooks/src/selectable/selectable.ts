/**
 * The select behavior: options, filtering, selection, the menu's keys, typeahead, and open and close with light
 * dismiss, with no markup, no styles and no trigger. `@vera-components/select`'s `<vera-select>` is one consumer; anyone
 * building their own list or menu on this gets the same keyboard contract without re-deriving it subtly wrong.
 *
 * A combobox trigger is its host's (`<vera-select>` keeps its own): the hook tells the host synchronously, through
 * `config.changed`, at every write that changes what a trigger shows, and asks it to refocus through
 * `config.focusTrigger`; a host's typed character goes to `typeahead`, one buffer per control.
 *
 * Everything here is a `createStore` store, so a host template that reads `select.state` re-renders
 * on exactly the changes it read — no subscription plumbing.
 */
import { createStore } from '@verajs/core';
import { lightDismiss } from '@verajs/hooks/light-dismiss';
import type { LifecycleElement } from '@verajs/hooks/light-dismiss';
/**
 * From its source, so it is built into this file: it keeps nothing between callers (each makes its own buffer), so a page may
 * hold it twice, and a page with a select alone loads one file and about 0.2 KB fewer. light-dismiss is by its specifier, a
 * file of its own that a page's combobox and mention-input load too.
 */
import { createTypeahead } from '../typeahead/typeahead.js';
import type { SelectConfig, SelectOption } from './types.js';

/**
 * The name a host component annotates its controller field with — `ReturnType` rather than a
 * hand-written interface, deliberately: a restated shape is the twin CODE-PRINCIPLES §1 forbids,
 * and here it would be a twin of the one thing in this package that changes most. Adding a member
 * to the returned object publishes it; there is no second list to remember.
 *
 * The cost of that choice, stated rather than discovered: every member of the returned object is
 * public API for life, so a helper that is not meant to be one stays a local and is not returned.
 */
export type SelectController = ReturnType<typeof selectable>;

export const selectable = (element: LifecycleElement, config: SelectConfig = {}) => {
  const state = createStore({
    open: false,
    /** Index into `matches`, not into `options` — the keyboard walks what is visible. */
    active: 0,
    search: '',
    options: [] as SelectOption[],
    value: [] as SelectOption[],
  });

  const multi = () => config.multi?.() === true;
  const disabled = () => config.disabled?.() === true;

  /** matches() is consulted several times per keystroke (rows, count, step, activate, render) —
   *  memoized per (options identity, search, remote) so the filter runs once per real change. */
  let memo: { options: SelectOption[]; search: string; remote: boolean; result: SelectOption[] } | null = null;
  const matches = (): SelectOption[] => {
    const remote = config.remote?.() === true;
    if (memo && memo.options === state.options && memo.search === state.search && memo.remote === remote)
      return memo.result;
    const needle = state.search.trim().toLowerCase();
    const result = remote
      ? [...state.options]
      : needle
        ? state.options.filter((option) => option.label.toLowerCase().includes(needle))
        : [...state.options];
    memo = { options: state.options, search: state.search, remote, result };
    return result;
  };

  /**
   * The one write path for options — active is tracked BY IDENTITY across the change: the
   * highlighted option keeps the highlight if it survives (a remote refresh reordering results
   * must not silently move it), and vanishes to the top if it does not.
   */
  const setOptions = (next: SelectOption[]) => {
    const previous = matches()[state.active];
    state.options = next;
    memo = null;
    /**
     * A selection made before its option existed carries a PLACEHOLDER label (the value string
     * itself — a value set before options, or a remote pick whose option later leaves the list).
     * When the real option now appears, adopt it so the label upgrades from the raw value to the
     * real text; keep the cached object when it does not (remote-safe — the label cache is the
     * whole point there). Same by-identity idea as the active tracking below.
     */
    if (state.value.length) {
      let upgraded = false;
      const merged = state.value.map((entry) => {
        const real = next.find((option) => option.value === entry.value);
        if (real && real !== entry) upgraded = true;
        return real ?? entry;
      });
      if (upgraded) {
        state.value = merged;
        config.changed?.();
      }
    }
    if (previous) {
      const index = matches().findIndex((option) => option.value === previous.value);
      state.active = index === -1 ? firstEnabled() : index;
    } else {
      state.active = firstEnabled();
    }
  };

  /** The create row's label — non-empty only when creatable, searched, and not an existing label. */
  const createLabel = (): string => {
    if (config.creatable?.() !== true) return '';
    const label = state.search.trim();
    if (!label) return '';
    return state.options.some((option) => option.label.toLowerCase() === label.toLowerCase()) ? '' : label;
  };

  /** The keyboard walks matches plus, when offered, the create row at the end. */
  const rowCount = () => matches().length + (createLabel() ? 1 : 0);

  const chosen = (option: SelectOption) => state.value.some((entry) => entry.value === option.value);

  /**
   * "A disabled row never takes the highlight" is an INVARIANT, not a per-handler courtesy — it
   * held at the arrow/hover/open doors while End, a remote refresh's fallback and a filter reset
   * all landed the tint on disabled rows Enter refuses (measured). Every door that places the
   * highlight absolutely goes through these two; the create row counts as walkable at both ends.
   */
  const firstEnabled = (): number => {
    const index = matches().findIndex((option) => !option.disabled);
    return index !== -1 ? index : createLabel() ? matches().length : -1;
  };
  const lastEnabled = (): number => {
    if (createLabel()) return matches().length;
    const rows = matches();
    for (let i = rows.length - 1; i >= 0; i--) if (!rows[i]?.disabled) return i;
    return -1;
  };

  const close = (refocus = true) => {
    if (!state.open) return;
    if (config.canToggle?.('closed') === false) return;
    state.open = false;
    state.search = '';
    state.active = 0;
    dismiss.deactivate();
    config.changed?.();
    config.onToggle?.('closed');
    if (refocus) config.focusTrigger?.();
  };

  /**
   * `highlight` is the caller's input modality. A keyboard open (Enter/ArrowDown/typeahead) needs
   * a starting row — selected option first, else the first enabled one, per the APG combobox — but
   * a POINTER open highlighting row 0 reads as a phantom hover (Brian saw it and called it one).
   * A real selection is highlighted regardless: that tint is information, not focus theater.
   */
  const open = (highlight = true) => {
    if (state.open || disabled()) return;
    if (config.canToggle?.('open') === false) return;
    state.open = true;
    pointerAt = null;
    const selected = matches().findIndex((option) => !option.disabled && chosen(option));
    state.active = selected !== -1 ? selected : highlight ? firstEnabled() : -1;
    dismiss.activate();
    config.changed?.();
    config.onToggle?.('open');
  };

  const dismiss = lightDismiss(element, (event) => {
    /** Escape refocuses the trigger (the user is keyboard-driving); an outside press must not steal focus. */
    close(event !== undefined);
  });

  const commit = (value: SelectOption[]) => {
    state.value = value;
    config.changed?.();
    config.onChange?.([...value]);
  };

  /** Back to nothing chosen — one commit, so `onChange` fires once, as a pick does. */
  const clear = () => {
    if (state.value.length) commit([]);
  };

  const pick = (option: SelectOption | undefined) => {
    if (!option || option.disabled || disabled()) return;
    if (multi()) {
      commit(chosen(option) ? state.value.filter((entry) => entry.value !== option.value) : [...state.value, option]);
    } else {
      /** The one already chosen is no change, and a native select says nothing for it. */
      if (!chosen(option)) commit([option]);
      close();
    }
  };

  /** Step the active row, skipping disabled options; wraps in both directions. The create row
   *  (index `matches().length`) is walkable and never disabled. */
  const step = (delta: number) => {
    const count = rowCount();
    if (count === 0) return;
    const rows = matches();
    /** From the cleared state (-1): ArrowDown starts at the top, ArrowUp at the bottom. */
    let next = state.active < 0 ? (delta > 0 ? -1 : 0) : state.active;
    for (let i = 0; i < count; i++) {
      next = (next + delta + count) % count;
      if (next >= rows.length || !rows[next]?.disabled) break;
    }
    state.active = next;
  };

  /** Activate row `index`: a real row picks; the create row hands the label to the host. */
  const activate = (index: number) => {
    if (disabled()) return;
    const rows = matches();
    if (index === rows.length && createLabel()) config.onCreate?.(createLabel());
    else pick(rows[index]);
  };

  // ── the handlers — bound by the host on its own nodes ───────────────────────────────────────────

  /**
   * One buffer per control (`@verajs/hooks/typeahead`), shared by every key path the host has: a word typed on a trigger and
   * then in the open menu is one word. Made at the first character: most controls on a page are never typed on.
   */
  let buffer: ReturnType<typeof createTypeahead> | null = null;
  /** A warm buffer means the user is mid-word: Space is then a character ("New York"), the native `<select>` rule. */
  const typingWarm = (now = Date.now()) => buffer !== null && buffer.warm(now);
  /** A typed character: opens the menu, then moves the highlight to the next enabled label with that prefix. A disabled control ignores it. */
  const typeahead = (character: string, now = Date.now()) => {
    if (disabled()) return;
    if (!state.open) open();
    const index = (buffer ??= /*@__NOINLINE__*/ createTypeahead()).type(character, now, matches(), state.active);
    if (index !== -1) state.active = index;
  };

  /** A key of an input method's composition: Safari's last one comes after it, with `isComposing` false and the code 229. */
  const composing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;

  /** Space must keep typing where text is being typed — the search input, or anything editable. */
  const typesText = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    return target != null && (target.localName === 'input' || target.localName === 'textarea' || target.isContentEditable === true);
  };

  /** One keydown for the open menu — arrows, Enter, Space, Tab. Escape belongs to `lightDismiss`. */
  const onMenuKeydown = (event: KeyboardEvent) => {
    if (composing(event)) return;
    if (event.key === ' ' && !typesText(event)) {
      /** Space selects like click and Enter — ARIA and native parity. Always consumed while the
       *  menu is open (even with no active row), or the browser scrolls the page underneath it. */
      event.preventDefault();
      activate(state.active);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      step(event.key === 'ArrowDown' ? 1 : -1);
    } else if ((event.key === 'Home' || event.key === 'End') && !typesText(event)) {
      event.preventDefault();
      state.active = event.key === 'Home' ? firstEnabled() : lastEnabled();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      activate(state.active);
    } else if (event.key === 'Tab') {
      close(false);
    }
  };

  const onSearchInput = (event: Event) => {
    state.search = (event.target as HTMLInputElement).value;
    state.active = firstEnabled();
    config.onSearch?.(state.search);
  };

  /** Delegated: one listener on the list, rows addressed by `data-index` — never per-row handlers. */
  const onListClick = (event: Event) => {
    const row = (event.target as Element).closest?.('[data-index]');
    if (row) activate(Number((row as HTMLElement).dataset['index']));
  };

  /**
   * The highlight is not sticky: when the pointer leaves the list it clears (-1 = no active row),
   * exactly as a CSS :hover would — the last-hovered row keeping the tint forever read as a
   * broken hover state, because visually it is one. Keyboard travel brings it straight back.
   */
  const onListLeave = () => {
    state.active = -1;
  };

  /**
   * Hover requires the pointer to have MOVED inside this open session. Engines re-dispatch
   * boundary/move events when content appears or scrolls under a PARKED cursor (measured:
   * Firefox synthesized a hover for the row under the resting mouse the instant a
   * keyboard-opened menu appeared beneath it, stealing the keyboard's starting highlight;
   * the same mechanism makes arrow-key scrolling fight the cursor). The first event after
   * open primes the coordinates and is ignored; only a real coordinate change highlights —
   * a moving mouse streams events, so priming is imperceptible.
   */
  let pointerAt: { x: number; y: number } | null = null;
  const onListHover = (event: Event) => {
    const { clientX: x, clientY: y } = event as PointerEvent;
    const moved = pointerAt !== null && (pointerAt.x !== x || pointerAt.y !== y);
    pointerAt = { x, y };
    if (!moved) return;
    const row = (event.target as Element).closest?.('[data-index]');
    if (!row) return;
    const index = Number((row as HTMLElement).dataset['index']);
    /** A disabled row never takes the highlight — hovering one showed the active tint while
     *  Enter refused, a mixed signal native selects do not send. */
    if (matches()[index]?.disabled) return;
    state.active = index;
  };

  return {
    state,
    matches,
    createLabel,
    rowCount,
    chosen,
    open,
    close,
    pick,
    clear,
    activate,
    step,
    setOptions,
    typeahead,
    typingWarm,
    handlers: { onMenuKeydown, onSearchInput, onListClick, onListHover, onListLeave },
  };
};
