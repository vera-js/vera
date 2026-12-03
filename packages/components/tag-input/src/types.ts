/** **@vera-components/tag-input's public types**: what its events carry. */

/** What changed the tags: Enter, a typed separator, a paste, the remove button, Backspace or Delete, a form reset, or the page (its own checkbox, a restored page). */
export type TagInputReason = 'enter' | 'separator' | 'paste' | 'button' | 'key' | 'reset' | 'page';

/** `beforetaginputadd`: the tag asked for. A listener that refuses it may set `message`, which the user is shown. */
export type TagInputAddDetail = { readonly tag: string; readonly reason: TagInputReason; message: string };

/** `beforetaginputremove`: the tag asked to go. */
export type TagInputRemoveDetail = { readonly tag: string; readonly reason: TagInputReason };

/** `taginputchange`: what came, what went, and the tags now, in order. */
export type TagInputChangeDetail = { readonly added: readonly string[]; readonly removed: readonly string[]; readonly tags: readonly string[]; readonly reason: TagInputReason };
