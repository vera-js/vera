/** **A value written into the author's field as the user would have**: what a component that picks for a field needs. */

/** By the prototype's setter: React keeps one of its own on the input, and ignores an `input` event after a write through it. */
export const writeField = (field: HTMLInputElement, value: string): void => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(field, value);
};

/** As the engine's own: both bubble, `input` leaves a shadow root and `change` does not. */
export const tellField = (field: HTMLInputElement, type: 'input' | 'change'): void => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  field.dispatchEvent(new win.Event(type, { bubbles: true, composed: type === 'input' }));
};
