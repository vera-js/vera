/** **The number as the reader's text**, for the element, whose attributes say how, and for the plain form, whose own attributes do, under `data-vera-`. */
import { holdsMarkup, languageOf, optionsOf, standing, writeText } from '@verajs/components-utils';
import type { IntlOptions } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

/** The attributes that are Intl.NumberFormat's options by name. */
export const NAMED = [
  'currency',
  'currency-display',
  'currency-sign',
  'unit',
  'unit-display',
  'notation',
  'compact-display',
  'sign-display',
  'minimum-fraction-digits',
  'maximum-fraction-digits',
  'maximum-significant-digits',
  'minimum-integer-digits',
  'minimum-significant-digits',
  'rounding-priority',
  'rounding-increment',
  'rounding-mode',
  'trailing-zero-display',
  'use-grouping',
];

/** `percent`, present: a share of one, written as a percentage. */
export const NAMES = ['percent', ...NAMED];

/** Intl's `style` is not an attribute here (HTML's `style` is taken): the currency, the unit or `percent` says it. */
const formatter = (language: string | undefined, given: IntlOptions, percent: boolean): Intl.NumberFormat =>
  new Intl.NumberFormat(language, {
    ...given,
    style: 'currency' in given ? 'currency' : 'unit' in given ? 'unit' : percent ? 'percent' : 'decimal',
  } as Intl.NumberFormatOptions);

/** The `<data>`'s number as written, or `null`. Kept as text: Intl reads a string exactly, where a double loses digits past 15. */
const numberOf = (data: HTMLDataElement | null): string | null => {
  const value = (data?.getAttribute('value') ?? '').trim();
  return value !== '' && Number.isFinite(Number(value)) ? value : null;
};

/** "false" is not one: a framework writes that word for a false one. */
const isPercent = (from: Element, prefix: string): boolean => {
  const written = from.getAttribute(`${prefix}percent`);
  return written !== null && (prefix === '' || written !== 'false');
};

/** Writes the number of a `<data>` as `from` asks. The last formatter is kept, and what it was made for: those in one list are nearly always asked for alike. */
export const createWriter = (prefix = ''): ((from: Element, data: HTMLDataElement) => void) => {
  let format: Intl.NumberFormat | undefined;
  let key = '';
  return (from, data) => {
    const value = numberOf(data);
    if (value === null) return;
    const language = languageOf(data);
    const percent = isPercent(from, prefix);
    const asked = optionsOf(from, NAMED, prefix);
    const now = JSON.stringify([language, percent, asked]);
    if (format === undefined || key !== now) {
      const make = (each: IntlOptions) => formatter(language, each, percent);
      /** One formatter where every option stands, which is nearly always; `standing` only when Intl refuses one. */
      try {
        format = make(asked);
      } catch {
        format = make(standing(make, asked));
      }
      key = now;
    }
    /** A string keeps every digit. The specification takes one; TypeScript's ES2022 library does not say so. */
    writeText(data, format.format(value as unknown as number));
  };
};

/** Development: what is wrong with `data`. Each code is named literally at its call. */
export const warnData = (subject: string, data: HTMLDataElement | null): void => {
  const value = data?.getAttribute('value') ?? null;
  if (data === null || value === null) console.warn(diagnostic('format-number', subject, 'format-number-no-data', __DEV__ && PROSE['format-number-no-data']()));
  else if (numberOf(data) === null) console.warn(diagnostic('format-number', subject, 'format-number-bad-value', __DEV__ && PROSE['format-number-bad-value'](value)));
  if (data !== null && holdsMarkup(data)) console.warn(diagnostic('format-number', subject, 'format-number-markup', __DEV__ && PROSE['format-number-markup']()));
};
/** Development: what `from` asks that Intl refuses. */
export const warnOptions = (subject: string, from: Element, prefix = ''): void =>
  void standing((each) => formatter(undefined, each, isPercent(from, prefix)), optionsOf(from, NAMED, prefix), (name, refused) =>
    console.warn(diagnostic('format-number', subject, 'format-number-bad-option', __DEV__ && PROSE['format-number-bad-option'](prefix + name, refused))),
  );
