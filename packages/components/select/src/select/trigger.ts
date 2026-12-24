/**
 * **The select's combobox trigger and search line**: the part of `<vera-select>` that `@verajs/hooks/selectable` does not
 * know about. The hook owns options, the highlight and the selection; a trigger with `role="combobox"`, its stamps and
 * its keys are select's, so a later list or menu can use the hook with no trigger at all.
 *
 * The division of labor is one rule: **select's template renders and binds its own nodes; this syncs nodes the user
 * supplied** (via `attach`, re-called on `slotchange`). Both kinds of trigger run the same handlers (the template binds
 * them, `attach` adds them as listeners), so slotted and default markup cannot drift.
 *
 * The hook calls `sync` synchronously at every write that changes what a trigger shows (open, close, a commit, a
 * label upgrade) through its `changed` callback, so a slotted trigger's `aria-expanded` is current in the same task as
 * the write, whether the write began here, in the menu's keys, or in a row click.
 */
import { flush } from '@verajs/core';
import type { SelectController } from '@verajs/hooks/selectable';

/**
 * User-supplied ("assigned") nodes wired imperatively. The template binds its own nodes reactively; only markup the
 * user slotted in arrives here. `fallbackTrigger` is the exception: select's own trigger, handed over so a close that
 * refocuses has somewhere to land when nothing is slotted; it is never stamped here (the template does that).
 */
export type AssignedParts = {
  trigger?: Element | undefined;
  value?: Element | undefined;
  /**
   * A slotted search input, stamped with combobox ARIA only. Its input and keydown events already bubble through the
   * slot into the menu's delegated handlers; adding listeners here double-fired every one of them (measured: Enter
   * picked, closed, reset the filter, then the bubbled Enter picked again from the unfiltered list).
   */
  search?: Element | undefined;
  fallbackTrigger?: Element | undefined;
};

/** What the trigger reads from its host: functions, so attribute changes stay live. */
export type TriggerHost = {
  /**
   * The host's id prefix for the ARIA stamped onto markup it does not render. `aria-controls` is an ID reference, and
   * a light-DOM host's ids share the page document with every other component's: two hosts both stamping
   * `aria-controls="listbox"` sent the second one's search input at the FIRST one's listbox.
   */
  ids: () => string;
  multi: () => boolean;
  disabled: () => boolean;
  /**
   * Clearable: Delete on the trigger clears the whole selection, and Backspace too in single mode (in multi it keeps
   * removing the last pill). The host renders its own clear control and calls `clear()`.
   */
  clearable: () => boolean;
  /** The search line, the page's or the select's own; null with none. */
  search: () => HTMLElement | null;
  /** Whether an open list is still to focus it: from the open until the frame that does. */
  awaiting: () => boolean;
};

export const createTrigger = (select: SelectController, host: TriggerHost) => {
  const { state } = select;
  let assigned: AssignedParts = {};
  const listboxId = () => `${host.ids()}listbox`;

  /**
   * THE STAMP MAP: the single source for every state attribute a trigger carries. The template spreads exactly this
   * object onto select's own trigger; `sync` applies the same object to a slotted one. One definition, two consumers.
   */
  const triggerStamps = (): Record<string, string> => ({
    'aria-expanded': String(state.open),
    'aria-disabled': String(host.disabled()),
    'data-state': state.open ? 'open' : 'closed',
  });

  /** The stamp map for the search line, by the same single-source rule. */
  const searchStamps = (activeId: string | null): Record<string, string> => ({
    'aria-controls': listboxId(),
    'aria-autocomplete': 'list',
    ...(state.open && activeId ? { 'aria-activedescendant': activeId } : {}),
  });

  /** Reflect state onto assigned nodes: the template's knowledge, applied to markup select does not render. */
  const sync = () => {
    if (assigned.trigger)
      for (const [name, value] of Object.entries(triggerStamps())) assigned.trigger.setAttribute(name, value);
    /** A slotted value node is stamped, never rewritten: you slot it, you own its children. */
    if (assigned.value) assigned.value.setAttribute('data-label', state.value.map((option) => option.label).join(', '));
  };

  /** Where a close that refocuses lands: the slotted trigger, else select's own. */
  const focus = () => ((assigned.trigger ?? assigned.fallbackTrigger) as HTMLElement | undefined)?.focus?.();

  const onTriggerClick = () => {
    if (host.disabled()) return;
    if (state.open) select.close();
    else select.open(false);
  };

  /** Whether the search took the focus: one in a list not drawn yet refuses it. */
  const toSearch = (search: HTMLElement) => {
    search.focus({ preventScroll: true });
    return (search.getRootNode() as Document | ShadowRoot).activeElement === search;
  };

  const onTriggerKeydown = (event: KeyboardEvent) => {
    // A key of an input method's composition: Safari's last one comes after it, with isComposing false and the code 229.
    if (host.disabled() || event.isComposing || event.keyCode === 229) return;
    /**
     * Opened, and the search not focused yet: a letter is for the search, and so is a key that erases, which would take a value away here.
     * It gets the focus now and the browser gives it the key. A list not drawn yet refuses the focus: then a letter goes on below,
     * and an erasing key does nothing. A word the typeahead has begun it goes on with. Tab leaves from the search too, as it does a frame later:
     * from here the next stop is that search, in the list it has just closed. Shift+Tab leaves from here: from the search its next stop is this trigger.
     */
    const erases = event.key === 'Backspace' || event.key === 'Delete';
    const leaves = event.key === 'Tab' && !event.shiftKey;
    if (state.open && host.awaiting() && (erases || leaves || (event.key.length === 1 && !select.typingWarm()))) {
      const search = host.search();
      if (search && (toSearch(search) || erases) && !leaves) return;
    }
    /** Clearable: Delete clears everything; Backspace too in single mode (multi keeps its chips gesture, below). */
    if (host.clearable() && state.value.length && (event.key === 'Delete' || (event.key === 'Backspace' && !host.multi()))) {
      event.preventDefault();
      select.clear();
      return;
    }
    /** The chips pattern: Backspace on the trigger removes the most recent pill in multi mode. */
    if (event.key === 'Backspace' && host.multi() && state.value.length) {
      event.preventDefault();
      select.pick(state.value[state.value.length - 1]);
      return;
    }
    /** A warm typeahead buffer makes Space a character ("New York"), the native `<select>` rule. */
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && (event.key !== ' ' || select.typingWarm())) {
      /**
       * Closed, and there is a search: the letter opens the list and is the first of the search's text. The list is drawn here and now, so the
       * search has the focus before this listener ends, and the browser types the letter there itself. In a microtask it was too late in Firefox.
       */
      const search = state.open ? null : host.search();
      if (search) {
        select.open();
        flush();
        if (state.open && toSearch(search)) return;
      }
      event.preventDefault();
      /** Not where the page refused to open it: the typeahead would ask again. */
      if (!search || state.open) select.typeahead(event.key);
      return;
    }
    if (state.open) {
      /** No search line means focus stays on the trigger, so it must drive the open menu too. */
      select.handlers.onMenuKeydown(event);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      select.open();
    }
  };

  /**
   * Wired once, tracked per NODE across its whole life, not against the previous assignment. Re-slotting a node away
   * and back (A → B → A) passed a "different from last" check and wired A twice; duplicate click listeners toggled
   * twice per click and the menu never opened.
   */
  const wired = new WeakSet<Element>();
  const wireTrigger = (trigger: Element) => {
    if (wired.has(trigger)) return;
    wired.add(trigger);
    trigger.addEventListener('click', onTriggerClick);
    trigger.addEventListener('keydown', onTriggerKeydown as EventListener);
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
  };

  /** ARIA only, no listeners: see `AssignedParts.search`. */
  const wireSearch = (search: Element) => {
    search.setAttribute('aria-controls', listboxId());
    search.setAttribute('aria-autocomplete', 'list');
  };

  /**
   * Hand over the user-supplied nodes and nothing else. Re-callable: select calls it again on `slotchange`. A node
   * swapped in is stamped now, not on the next state change.
   */
  const attach = (parts: AssignedParts) => {
    if (parts.trigger && parts.trigger !== assigned.trigger) wireTrigger(parts.trigger);
    if (parts.search && parts.search !== assigned.search) wireSearch(parts.search);
    assigned = { ...parts };
    sync();
  };

  return { attach, sync, focus, triggerStamps, searchStamps, onTriggerClick, onTriggerKeydown };
};
