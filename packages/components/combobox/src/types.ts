/** How a suggestion was chosen. */
export type ComboboxReason = 'pointer' | 'keyboard';
/** `beforecomboboxselect`'s and `comboboxselect`'s detail. `option` is the author's own `<option>` or row. */
export type ComboboxSelectDetail = { value: string; label: string; option: HTMLElement; reason: ComboboxReason };
