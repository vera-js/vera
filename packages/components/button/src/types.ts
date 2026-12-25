/** The types that more than one file of the package uses, or that it gives out. */

/** What the name check read from one control. */
export type NameReading = {
  /** The computed accessible name, flattened. */
  name: string;
  /** The text a sighted user sees on the control, flattened. */
  visible: string;
  /** The name came from `aria-label` or `aria-labelledby` (written by the author), not from the content. */
  explicit: boolean;
};
