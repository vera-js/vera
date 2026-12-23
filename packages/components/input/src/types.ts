/** **@vera-components/input's types**: what its files share, and the element as a page types it. */

/** What `define` hands the setup: the element, with its declared attributes as props. */
export interface InputHost extends HTMLElement {
  /** These four go on the input the element rendered, and follow; an input of the author's is never written with them. */
  name: string | null;
  type: string | null;
  placeholder: string | null;
  autocomplete: string | null;
  clearable: string | null;
  clearLabel: string | null;
  loading: string | null;
  reveal: string | null;
  revealLabel: string | null;
  capsLockHint: string | null;
  capsLockMessage: string | null;
  scale: string | null;
  shortcut: string | null;
  /** A server's input beside the author's nodes, served as it is and never rendered over. `_$`, so no build mangles it, nor the next three. */
  _$inputKept$?: HTMLInputElement | null;
  /** A text given to `value` while there is no input for it. Undefined until one is given or the default input is drawn, null after. */
  _$inputWaiting$?: string | null;
  /** The host says no default text for the server's input: the page's own script may be about to give what the server drew, or nothing, again. */
  _$inputServed$?: boolean;
  /** While `clearable`: reads again whether the clear button shows, for a text a script wrote (it fires no `input`). */
  _$inputShow$?: (() => void) | undefined;
}

/** `<vera-input>` as a page meets it: its options, and the text of the input inside. */
export interface InputElement extends InputHost {
  /** The input's current text, `''` with no input inside. A write fires no event, as on a plain input. */
  value: string;
}
