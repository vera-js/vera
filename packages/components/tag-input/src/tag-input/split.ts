/** Whether `text` holds one of `separators` (each character is one) or a line break, which always separates. */
export const separates = (text: string, separators: string): boolean => [...text].some((character) => character === '\n' || character === '\r' || separators.includes(character));

/** `text` cut at every separator and line break: every piece, empty ones too, as written. The last is what no separator ended. */
export const pieces = (text: string, separators: string): string[] => {
  const out = [''];
  for (const character of text)
    if (separates(character, separators)) out.push('');
    else out[out.length - 1] += character;
  return out;
};

/** A tag as it is kept: its ends trimmed and each run of white space one space. */
export const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** What two tags are compared by: the same letters however composed, in any case. */
export const sameAs = (text: string): string => tidy(text).normalize('NFC').toLowerCase();
