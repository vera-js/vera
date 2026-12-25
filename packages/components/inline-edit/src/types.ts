/** **@vera-components/inline-edit's public types**: what its event carries. */

/** `inlineeditsave`'s detail. `waitUntil` counts only while the event is being dispatched, as a service worker's does. */
export type InlineEditSaveDetail = { value: string; previous: string; waitUntil: (saved: Promise<unknown>) => void };

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    inlineeditsave: CustomEvent<InlineEditSaveDetail>;
  }
}
