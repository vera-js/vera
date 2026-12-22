/**
 * **@verajs/hooks/selectable**: the select behavior (options, filtering, single and multi selection, the keyboard walk,
 * typeahead, open and close with light dismiss), with no trigger. Renamed from `@verajs/hooks`' `useSelect` (2026-11-21), then
 * from `@vera-hooks/listbox` (2026-12-17), for its behavior rather than one ARIA role it can serve. The combobox trigger it
 * held left with the second rename: it is `<vera-select>`'s own.
 */
export type * from './types.js';
export { selectable } from './selectable.js';
export type { SelectController } from './selectable.js';
