/** The types that more than one file of the package uses, or that it gives out. */

/** Where the marks stand: on the element around the `<dialog>`, or on the page's own `<dialog>`. `at` is the dialog, with a guard on what carries the marks, and what follows it. */
export type Form = { at: (guard?: string, rest?: string) => string; placement: string; narrow: string; nonmodal: string };
