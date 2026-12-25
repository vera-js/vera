/** The types that more than one file of the package uses, or that it gives out. */

/** `formatRange` is in every engine the look is for, and in TypeScript's library from ES2023, one above this repo's. */
export interface NumberTexts extends Intl.NumberFormat {
  formatRange(start: number, end: number): string;
}

/** What the element serves now. */
export type Served = {
  /** What its options begin with: nothing on the tag, `data-vera-` on the page's own. */
  prefix: string;
  /** The slider; of two, the low end. */
  control: HTMLInputElement | null;
  /** The high end, where the author wrote a second. */
  high: HTMLInputElement | null;
  value: Element | null;
  release: (() => void) | undefined;
  /** `aria-valuetext` is ours to write: a unit is asked, and the author wrote none. */
  speaks: boolean;
  /** The same for the high end's. */
  speaksHigh: boolean;
  /** The last text's formatter, and the language and unit it was made for. */
  key: string | undefined;
  format: NumberTexts | undefined;
  timer: number | undefined;
  /** Development: `range-value-markup` was said for this host. Never set in production. */
  saidMarkup?: boolean;
};
