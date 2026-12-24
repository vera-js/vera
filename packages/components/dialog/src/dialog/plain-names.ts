/** The marks of the plain form, on the page's own `<dialog>`. */
export const PLAIN = 'dialog[data-vera-dialog]';
/** The page wants it open. "false" is not open: a framework writes that word for a false one. */
export const NAME = 'data-vera-open';
export const WANTED = `${PLAIN}[${NAME}]:not([${NAME}="false"])`;
/** Each try to leave it asks the page: the `./plain-ask` entry. */
export const ASKS = `${PLAIN}[data-vera-dismiss="ask"]`;
/** Beside the page. */
export const BESIDE = '[data-vera-nonmodal]:not([data-vera-nonmodal="false"])';
/** On a document or a shadow root whose marked dialogs the script serves (`adopt`), whichever copy of it. */
export const ADOPTED = '_$veraDialogPlain$';
export const ANIMATION = 'vera-dialog-settle';
