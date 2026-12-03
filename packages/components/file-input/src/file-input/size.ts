/** The units written in `max-size` and in the list, a thousand apart: what `Intl` calls them, and what macOS and the units' own standard mean. */
const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
const WRITTEN = ['b', 'kb', 'mb', 'gb'];

/** `max-size` as bytes: "500", "500 kB", "2.5MB", in any case. `null` when it is none of these. */
export const parseSize = (text: string): number | null => {
  const found = /^\s*(\d+(?:\.\d+)?)\s*([kmg]?b)?\s*$/i.exec(text);
  return found === null ? null : Number(found[1]) * 1000 ** WRITTEN.indexOf((found[2] ?? 'b').toLowerCase());
};

/** A size as text in `language`: one decimal from a kilobyte up, and never "1,000 kB" for what rounds to a megabyte. */
export const formatSize = (bytes: number, language?: string): string => {
  let at = 0;
  let value = bytes;
  while (at < UNITS.length - 1 && Math.round(value * 10) / 10 >= 1000) {
    value /= 1000;
    at++;
  }
  return new Intl.NumberFormat(language, { style: 'unit', unit: UNITS[at], unitDisplay: at === 0 ? 'long' : 'short', maximumFractionDigits: 1 }).format(value);
};
