/** The types that more than one file of the package uses, or that it gives out. */

/** The detail of `copying` (cancelable), fired on the button and bubbling, as the other two are. Its `text` may be changed. */
export type CopyingDetail = { text: string };

/** The detail of `copydone`: what was copied. */
export type CopyDoneDetail = { text: string };

/** The detail of `copyfail`: what the clipboard refused with. */
export type CopyFailDetail = { error: unknown };
