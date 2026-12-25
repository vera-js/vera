/** The types that more than one file of the package uses, or that it gives out. */

/**
 * **What the render shows**: `null` while the picture stands for itself (loaded, or still on its way), else the
 * fallback, with the `alt` beside it (`null` when there is no `<img>` or it has no `alt`, so nothing else speaks).
 */
export type Fallback = { readonly alt: string | null } | null;
