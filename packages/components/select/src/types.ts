/**
 * The package's shared types — one `types.ts` at the import-graph root, per CODE-PRINCIPLES §1.
 */
import type { SelectOption } from '@verajs/hooks/selectable';

/**
 * The shape every component's surface declaration satisfies (`src/select/surface.ts` here). It lives in
 * `@verajs/shared-types` so every component package declares against one shape, not a copy each; read its doc there.
 */
export type { ComponentSurface } from '@verajs/shared-types';

/** Consecutive options that share a group, with each one's index in the filtered rows. */
export type Segment = { group: string | null; rows: { option: SelectOption; index: number }[] };

/** Rows `start` to `end` (not included), drawn after `gap` pixels of empty list. */
export type Run = { gap: number; start: number; end: number };

/** What to draw: one or two runs, then `tail` pixels of empty list. */
export type Span = { runs: Run[]; tail: number };

/** Which rows of a long list are drawn, by what is seen of it. */
export type SelectWindow = {
  /** The rows to draw for `count` rows; `keep` (the active row, or -1) is among them. */
  span: (count: number, keep: number) => Span;
  /** The span's rows in their segments, between gaps. `uid` prefixes the ids, as a short list's rows do. */
  draw: (segments: Segment[], span: Span, active: number, uid: string, chosen: (option: SelectOption) => boolean) => unknown[];
  /** After a draw: measures the rows drawn and keeps the first row in view where it was. */
  settle: (list: HTMLElement) => void;
  /**
   * The draw's span, with the select's bookkeeping kept here so the eager bundle carries one call: at an open, the view
   * moves to `active` (the chosen row) before the menu paints; while open, the rows are measured once drawn. `active`
   * past the rows (the create row) keeps none. `options` are the rows, in order (a search's matches); `root` is where the
   * list is.
   */
  view: (options: readonly SelectOption[], active: number, open: boolean, root: ParentNode) => Span;
};
