/** **`<vera-listbox>`'s vocabulary: its events' details and the element as its setup sees it.** */

/** What chose: a press, or a key (a screen reader's own click too). */
export type ListboxReason = 'pointer' | 'keyboard';

/** `beforelistboxselect` and `listboxselect`: the rows chosen after the change, in the list's order. */
export type ListboxSelectDetail = { items: Element[]; reason: ListboxReason };

/** What `define` hands the setup: the element, with its private state, and the platform's form members it shows. */
export interface ListboxHost extends HTMLElement {
  /** Disabled by its own attribute or a fieldset, as the platform's callback last said. `_$`, so no build mangles it. */
  _$listboxOff$: boolean;
  /** As on a native control; absent before the element first connects. */
  readonly form?: HTMLFormElement | null;
  readonly labels?: NodeList;
  readonly validity?: ValidityState;
  readonly validationMessage?: string;
  readonly willValidate?: boolean;
  /** One per element for life, and a setup runs again at every reconnect. Read only here; `_$`, so no build mangles it. */
  _$listboxForm$?: ElementInternals;
  /** The connected setup's own reading of the controls, for the two validity methods. */
  _$listboxRead$?: () => void;
}

/** What a served host hands back. `read` reads the controls: a value a script wrote to `checked` raises no event. */
export type Served = { read: () => void; disable: (disabled: boolean) => void; release: () => void };
