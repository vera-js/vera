/** `<vera-table>` as the class in `./vera-table.js`. */
import '@vera-components/table';

export declare class VeraTable extends HTMLElement {
  /** The packages that a page loads for the tag: what this file needs when it runs. */
  static dependencies: readonly string[];
  /** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */
  static styles: unknown;
  zebra: string | null;
  density: string | null;
  borders: string | null;
  sticky: string | null;
  stacked: string | null;
  sort: string | null;
}

declare global {
  interface HTMLElementTagNameMap {
    'vera-table': VeraTable;
  }
}
