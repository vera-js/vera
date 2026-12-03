import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-format-number>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const formatNumberSurface = {
  tag: 'vera-format-number',
  description:
    "Writes the author's own <data value> as a plain number, a currency, a unit or a percentage, in the language around it. Its attributes are Intl.NumberFormat's options. With no script, and from a server, the author's own text shows.",
  attributes: [
    { name: 'currency', description: 'An ISO 4217 code ("EUR"): the number is that much money. It wins over unit and percent. Followed, as every attribute here is.' },
    { name: 'currency-display', description: 'symbol, narrowSymbol, code or name.' },
    { name: 'currency-sign', description: 'accounting: a negative amount as accountants write it. Else standard.' },
    { name: 'unit', description: 'A unit Intl knows ("kilometer", "megabyte-per-second"). It wins over percent.' },
    { name: 'unit-display', description: 'short, long or narrow.' },
    { name: 'percent', description: 'Present: the value is a share of one, so 0.25 reads 25%.' },
    { name: 'notation', description: 'compact ("1.2K"), scientific, engineering or standard.' },
    { name: 'compact-display', description: 'short ("1.2K") or long ("1.2 thousand"), with notation="compact".' },
    { name: 'sign-display', description: 'exceptZero ("+3", for a change), always, never, negative or auto.' },
    { name: 'minimum-fraction-digits', description: 'At least this many decimals.' },
    { name: 'maximum-fraction-digits', description: 'At most this many decimals; the rest is rounded.' },
    { name: 'maximum-significant-digits', description: 'At most this many digits that carry value.' },
    { name: 'minimum-integer-digits', description: 'At least this many whole digits, zeros in front ("007").' },
    { name: 'minimum-significant-digits', description: 'At least this many digits that carry value, zeros after.' },
    { name: 'rounding-priority', description: 'With both kinds of digits limited: lessPrecision or morePrecision wins. Else auto (significant).' },
    { name: 'rounding-increment', description: 'Rounded to a step of this many of the last decimal (5 with two decimals: to 0.05), with one fraction-digits count.' },
    { name: 'rounding-mode', description: 'How the rest is rounded: halfExpand (the default), ceil, floor, expand, trunc, halfCeil, halfFloor, halfTrunc or halfEven.' },
    { name: 'trailing-zero-display', description: 'stripIfInteger: a whole number drops the decimals the minimum asked for. Else auto.' },
    { name: 'use-grouping', description: 'always, auto, or min2 (no separator in a four-digit number). An engine without these values keeps its own.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [],
  states: [],
  customStates: [],
  tokens: [],
} as const satisfies ComponentSurface;
