/** A key of an input method's composition, so nobody else's. Safari sends its last one after the composition, with the code 229. */
export const composing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;
