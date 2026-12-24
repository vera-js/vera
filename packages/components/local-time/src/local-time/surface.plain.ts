import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-local-time]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const localTimePlainSurface = {
  description: "Your own <time>, written in the reader's language and time zone.",
  attributes: [
    { name: 'data-vera-local-time', on: 'a <time datetime>', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-date-style', on: 'the <time>', values: ['full', 'long', 'medium', 'short'], description: 'The date at that length. Without it and any other here, medium.' },
    { name: 'data-vera-time-style', on: 'the <time>', values: ['full', 'long', 'medium', 'short'], description: 'The time at that length. Without it, no time beside a date, unless a part is asked for.' },
    { name: 'data-vera-weekday', on: 'the <time>', values: ['long', 'short', 'narrow'], description: 'The day of the week. Without it, none.' },
    { name: 'data-vera-year', on: 'the <time>', values: ['numeric', '2-digit'], description: 'The year. Without it, none, once another part is asked for.' },
    { name: 'data-vera-month', on: 'the <time>', values: ['numeric', '2-digit', 'long', 'short', 'narrow'], description: 'The month. Without it, none, once another part is asked for.' },
    { name: 'data-vera-day', on: 'the <time>', values: ['numeric', '2-digit'], description: 'The day of the month. Without it, none, once another part is asked for.' },
    { name: 'data-vera-hour', on: 'the <time>', values: ['numeric', '2-digit'], description: 'The hour. Without it, none.' },
    { name: 'data-vera-minute', on: 'the <time>', values: ['numeric', '2-digit'], description: 'The minutes. Without it, none.' },
    { name: 'data-vera-second', on: 'the <time>', values: ['numeric', '2-digit'], description: 'The seconds. Without it, none.' },
    { name: 'data-vera-time-zone-name', on: 'the <time>', values: ['short', 'long', 'shortOffset', 'longOffset', 'shortGeneric', 'longGeneric'], description: "The zone's name beside the time. Without it, none." },
    { name: 'data-vera-time-zone', on: 'the <time>', description: `The zone it is written in: any IANA name ("Europe/Paris"). Without it, the reader's.` },
    { name: 'data-vera-hour-cycle', on: 'the <time>', values: ['h23', 'h12', 'h11', 'h24'], description: 'How the hours are counted. Without it, as the language has it.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: [],
} as const satisfies AttributeSurface;
