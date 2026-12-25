/** The types that more than one file of the package uses, or that it gives out. */

/** What is kept of a bar: whether it was seen incomplete and whether it has completed since, and the last text's formatter with the language and unit it was made for. */
export type Seen = { started: boolean; completed: boolean; key: string | undefined; format: Intl.NumberFormat | undefined };
