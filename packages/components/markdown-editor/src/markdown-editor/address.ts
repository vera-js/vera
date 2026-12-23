/** **A link's address**: what may be one, and how it is written in Markdown. Pure. */

/** Whether an address opens a page, a mail or a call. A relative one does; a scheme is read as the browser reads it, which passes over what is not seen. */
export const isOpenable = (address: string): boolean => {
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(address.replace(/[\0- ]+/g, ''))?.[1];
  return scheme === undefined || ['http', 'https', 'mailto', 'tel'].includes(scheme.toLowerCase());
};

/** As a link's address: one with a bracket, an angle or a space in it is written so that it ends where it ends. */
export const written = (address: string): string => (/[()<>\s]/.test(address) ? `<${address.replace(/</g, '%3C').replace(/>/g, '%3E')}>` : address);
