/** **@vera-components/otp-input's public types**: what its event carries. */

/** `otpcomplete`: the code as it is in the input. */
export type OtpCompleteDetail = { readonly value: string };

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    otpcomplete: CustomEvent<OtpCompleteDetail>;
  }
}

/** A code's field, served. */
export type Code = { on: (event: Event) => void; stop: () => void };
