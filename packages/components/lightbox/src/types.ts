/** The types that more than one file of the package uses, or that it gives out. */

/** `lightboxchange`'s detail: the image now shown, from 0, of how many, once the list is still. */
export type LightboxChangeDetail = { index: number; count: number };

/** `lightboxaction`'s detail: the action's `value` (else its text), the image shown, from 0, and that image's link. */
export type LightboxActionDetail = { value: string; index: number; item: HTMLAnchorElement };
