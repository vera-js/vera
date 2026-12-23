/** **A link's address**: what may be one, and how it is written in Markdown. Pure. */

/** Whether an address opens a page, a mail or a call. A relative one does; a scheme is read as the browser reads it, which passes over what is not seen. */
export const isOpenable = (address: string): boolean => {
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(address.replace(/[\0- ]+/g, ''))?.[1];
  return scheme === undefined || ['http', 'https', 'mailto', 'tel'].includes(scheme.toLowerCase());
};

/**
 * An address as Markdown reads it back: `&copy;` and a backslash are signs there too, and would send the link elsewhere, and a `|` ends a table's cell. One with a parenthesis or a
 * space in it stands in angle brackets, so it ends where it ends, and an angle of its own is percent-encoded. A line break is left out, as a browser does.
 */
export const written = (address: string): string => {
  const text = address
    .replace(/[\t\n\r]/g, '')
    .replace(/[\\|]/g, '\\$&')
    .replace(/&(?=#?\w+;)/g, '&amp;')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E');
  return /[()\s]/.test(text) ? `<${text}>` : text;
};

const pointOf = (digits: string): string => {
  const code = Number(`${/^x/i.test(digits) ? '0' : ''}${digits}`);
  return code === 0 || code > 0x10ffff ? '\ufffd' : String.fromCodePoint(code);
};
/** Words of the text without their escapes. Of the names of signs only `&amp;` is read: another stays as it stands, and opens nothing by it. */
export const unescaped = (text: string): string =>
  text.replace(/\\([!-/:-@[-`{-~])|&(?:amp|#(\d{1,7}|x[\da-f]{1,6}));/gi, (_, sign?: string, digits?: string) => sign ?? (digits === undefined ? '&' : pointOf(digits)));
/** The other way: the address a link in the text goes to. */
export const readAddress = (text: string): string => unescaped(text.replace(/^<([^]*)>$/, '$1'));

/** Words of the page's as they look, in a link's brackets. */
export const shownAs = (words: string): string => words.replace(/\s+/g, ' ').replace(/&(?=#?\w+;)|[\\[\]*_`<|]/g, '\\$&');
