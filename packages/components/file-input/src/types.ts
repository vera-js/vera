/** **@vera-components/file-input's public types**: what its events carry. */

/** What changed the files: the platform's picker, a drop, a remove button, a form reset, what was chosen before the element served it, or a script. */
export type FileInputReason = 'pick' | 'drop' | 'remove' | 'reset' | 'restore' | 'script';

/** A chosen file and its row in the list. The row is yours to add to: a progress bar, a status. */
export type FileInputFile = { readonly file: File; readonly row: HTMLLIElement };

/** `fileinputchange`: what came and what went. A removed file's row has left the list. */
export type FileInputChangeDetail = { readonly added: readonly FileInputFile[]; readonly removed: readonly FileInputFile[]; readonly reason: FileInputReason };

/** `beforefileinputdrop`: the files a drop would choose. */
export type FileInputDropDetail = { readonly files: readonly File[] };
