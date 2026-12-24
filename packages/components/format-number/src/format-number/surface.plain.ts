import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-format-number]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const formatNumberPlainSurface = {
  description: "Your own <data>, its number written in the reader's language.",
  attributes: [
    { name: 'data-vera-format-number', on: 'a <data value>', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-currency', on: 'the <data>', description: 'An amount of money: any ISO 4217 code ("EUR"). Without it, no currency.' },
    { name: 'data-vera-currency-display', on: 'the <data>', values: ['symbol', 'narrowSymbol', 'code', 'name'], description: 'How the currency is written. Without it, symbol.' },
    { name: 'data-vera-currency-sign', on: 'the <data>', values: ['accounting', 'standard'], description: 'How a negative amount is. Without it, standard.' },
    { name: 'data-vera-unit', on: 'the <data>', description: 'A unit Intl.NumberFormat knows ("kilometer"). Without it, none.' },
    { name: 'data-vera-unit-display', on: 'the <data>', values: ['short', 'long', 'narrow'], description: 'How the unit is written. Without it, short.' },
    { name: 'data-vera-percent', on: 'the <data>', description: 'A share of one, so 0.25 reads 25%. It only has to be there; "false" is as if it were not. Without it, a plain number.' },
    { name: 'data-vera-notation', on: 'the <data>', values: ['compact', 'scientific', 'engineering', 'standard'], description: 'How a large number is. Without it, standard.' },
    { name: 'data-vera-compact-display', on: 'the <data>', values: ['short', 'long'], description: 'With compact: "1.2K" or "1.2 thousand". Without it, short.' },
    { name: 'data-vera-sign-display', on: 'the <data>', values: ['exceptZero', 'always', 'never', 'negative', 'auto'], description: 'When the sign shows. Without it, auto.' },
    { name: 'data-vera-minimum-fraction-digits', on: 'the <data>', description: 'At least this many decimals: a number. Without it, as the kind of number has.' },
    { name: 'data-vera-maximum-fraction-digits', on: 'the <data>', description: 'At most this many decimals: a number. Without it, as the kind of number has.' },
    { name: 'data-vera-maximum-significant-digits', on: 'the <data>', description: 'At most this many digits that carry value: a number. Without it, no limit.' },
    { name: 'data-vera-minimum-integer-digits', on: 'the <data>', description: 'At least this many whole digits: a number. Without it, one.' },
    { name: 'data-vera-minimum-significant-digits', on: 'the <data>', description: 'At least this many digits that carry value: a number. Without it, no limit.' },
    { name: 'data-vera-rounding-priority', on: 'the <data>', values: ['lessPrecision', 'morePrecision', 'auto'], description: 'Which limit wins, with both kinds. Without it, auto.' },
    { name: 'data-vera-rounding-increment', on: 'the <data>', description: 'The step of the last decimal it is rounded to: a number. Without it, one.' },
    { name: 'data-vera-rounding-mode', on: 'the <data>', values: ['halfExpand', 'ceil', 'floor', 'expand', 'trunc', 'halfCeil', 'halfFloor', 'halfTrunc', 'halfEven'], description: 'How the rest is rounded. Without it, halfExpand.' },
    { name: 'data-vera-trailing-zero-display', on: 'the <data>', values: ['stripIfInteger', 'auto'], description: 'Whether a whole number drops its decimals. Without it, auto.' },
    { name: 'data-vera-use-grouping', on: 'the <data>', values: ['always', 'auto', 'min2'], description: 'The separator between thousands. Without it, as the language has it.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: [],
} as const satisfies AttributeSurface;
