/** The types that more than one file of the package uses, or that it gives out. */

/** Why the selected tab changed: a press, a key, find-in-page reaching a hidden panel, or the selected tab disabled. */
export type TabChangeReason = 'pointer' | 'keyboard' | 'find' | 'disabled';

/** `beforetabchange` and `tabchange`'s detail. */
export type TabChangeDetail = { value: string; previous: string | null; reason: TabChangeReason };
