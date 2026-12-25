/** The types that more than one file of the package uses, or that it gives out. */

/** A row as typeahead reads it: its label, and whether it may take the highlight. */
export type TypeaheadRow = { readonly label: string; readonly disabled?: boolean | undefined };
