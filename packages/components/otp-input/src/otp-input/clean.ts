/**
 * What of a pasted `text` a code field takes: full-width characters folded to their plain form, then digits alone, or
 * letters and digits of any script. '' when nothing is left.
 */
export const clean = (text: string, digits: boolean): string => text.normalize('NFKC').replace(digits ? /[^0-9]/g : /[^\p{L}\p{N}]/gu, '');
