/**
 * **<vera-format-number>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the
 * `./element` entry registers nothing.
 *
 * The number is the author's own `<data value>`, whose text is right with no script. The element rewrites that text and
 * nothing else, and leaves it as it stands when it goes: the page may have written its own by then, and an old one put
 * back would be wrong.
 */
import { effect, isServer } from '@verajs/core';
import { holdsMarkup, languageOf, optionsOf, servingText, standing, writeText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import type { IntlOptions } from '@verajs/components-utils';
import { PROSE } from './diagnostics.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: the one observer hears the host's too. */
export const options = {
  tag: 'vera-format-number',
  /** Nothing is rendered: the `<data>` is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** The attributes that are Intl.NumberFormat's options by name. */
const NAMED = [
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

/** What the observer hears, on the host and on the `<data>`. */
const HEARD = ['value', 'lang', 'percent', ...NAMED];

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

/** The number written while connected. Returns the release. */
const telling = (host: Element): (() => void) | undefined => {
  /** The last formatter, and what it was made for; and the attributes development last checked. */
  let format: Intl.NumberFormat | undefined;
  let key = '';
  let warned = '';

  /** Development: the warnings this host calls for. Each code is named literally at its call. */
  const warn = (data: HTMLDataElement | null): void => {
    const subject = `<${host.localName}>`;
    const value = data?.getAttribute('value') ?? null;
    if (data === null || value === null) console.warn(diagnostic('format-number', subject, 'format-number-no-data', __DEV__ && PROSE['format-number-no-data']()));
    else if (numberOf(data) === null) console.warn(diagnostic('format-number', subject, 'format-number-bad-value', __DEV__ && PROSE['format-number-bad-value'](value)));
    if (data !== null && holdsMarkup(data)) console.warn(diagnostic('format-number', subject, 'format-number-markup', __DEV__ && PROSE['format-number-markup']()));
    /** Its own key: a value too bad to write makes no formatter, and the options are still checked. */
    const now = JSON.stringify([host.hasAttribute('percent'), optionsOf(host, NAMED)]);
    if (warned === now) return;
    warned = now;
    standing((each) => formatter(undefined, each, host.hasAttribute('percent')), optionsOf(host, NAMED), (name, refused) =>
      console.warn(diagnostic('format-number', subject, 'format-number-bad-option', __DEV__ && PROSE['format-number-bad-option'](name, refused))),
    );
  };

  const served = servingText<HTMLDataElement>(
    host,
    'data',
    HEARD,
    (data) => {
      const value = numberOf(data);
      if (data === null || value === null) return;
      const language = languageOf(data);
      const percent = host.hasAttribute('percent');
      const asked = optionsOf(host, NAMED);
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
    },
    __DEV__ ? warn : undefined,
  );
  return served?.release;
};

/**
 * The setup: no render (the `<data>` is the author's). One effect, before paint, so the plain number is not painted
 * first once the script is there. A server does nothing: what it has already formatted shows.
 */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(() => telling(host), { timing: 'layout' });
  return undefined;
};
