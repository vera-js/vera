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

/** The page's own field. */
export type Field = HTMLInputElement | HTMLTextAreaElement;

/** A field served as one that is edited in place. */
export type Edit = {
  on: (event: Event) => void;
  /** A press on the page's save or cancel button, or on what else belongs to the field, is down: focus leaving the field for it is not "leaving". */
  press: () => void;
  /** Focus left the field, or what is around it. */
  left: () => void;
  part: (name: string | null) => void;
  /** The field's value is the saved one, after a reset. */
  settle: () => void;
  unfail: () => void;
  stop: () => void;
};
