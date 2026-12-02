/**
 * **`strict`'s one message on the input**, set and taken back by its own text: a message the page set with
 * `setCustomValidity` is never replaced, and never cleared.
 */
export type Refusal = { set: (message: string) => void; clear: () => void };

export const createRefusal = (input: HTMLInputElement): Refusal => {
  /** What we last wrote; '' when nothing on the input is ours. */
  let ours = '';
  return {
    set: (message) => {
      if (input.validity.customError) return;
      ours = message;
      input.setCustomValidity(message);
    },
    clear: () => {
      /** A disabled or read-only input answers no message, so there the flag alone is asked. */
      if (ours !== '' && input.validity.customError && (!input.willValidate || input.validationMessage === ours)) input.setCustomValidity('');
      ours = '';
    },
  };
};
