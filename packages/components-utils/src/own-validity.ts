/** The parts of a control the validity door uses. */
interface Validated extends Element { readonly validity: ValidityState; readonly validationMessage: string; setCustomValidity: (message: string) => void }

/**
 * **A custom validity message that gives way to the page's.** The returned function sets `message` ('' clears ours). A
 * custom error it did not write is the page's and is left, so two owners never erase each other's. A control barred from
 * validation (disabled, read-only) reads its message as '', which is not a sign of another owner.
 */
export const ownValidity = (control: Validated): ((message: string) => void) => {
  let ours = '';
  return (message) => {
    const shown = control.validity.customError ? control.validationMessage : '';
    if (shown !== '' && shown !== ours) return;
    if (message === '' && ours === '') return;
    ours = message;
    control.setCustomValidity(message);
  };
};
