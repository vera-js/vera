/** The types that more than one file of the package uses, or that it gives out. */

/** `lightboxchange`'s detail: the picture now shown, from 0, of how many, once the list is still. */
export type LightboxChangeDetail = { index: number; count: number };

/** `lightboxaction`'s detail: the action's `value` (else its text), the picture shown, from 0, and that picture's link. */
export type LightboxActionDetail = { value: string; index: number; item: HTMLAnchorElement };
