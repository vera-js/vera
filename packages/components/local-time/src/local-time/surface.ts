import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-local-time>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const localTimeSurface = {
  tag: 'vera-local-time',
  description:
    "Writes the author's own <time datetime> in the reader's time zone and the language around it. Its attributes are Intl.DateTimeFormat's options. A date with no time is never moved by a zone. With no script, and from a server, the author's own text shows.",
  attributes: [
    { name: 'date-style', description: 'full, long, medium or short. Cannot join the part attributes below. Followed, as every attribute here is.' },
    { name: 'time-style', description: 'full, long, medium or short. Cannot join the part attributes below.' },
    { name: 'weekday', description: 'long, short or narrow.' },
    { name: 'year', description: 'numeric or 2-digit.' },
    { name: 'month', description: 'numeric, 2-digit, long, short or narrow.' },
    { name: 'day', description: 'numeric or 2-digit.' },
    { name: 'hour', description: 'numeric or 2-digit.' },
    { name: 'minute', description: 'numeric or 2-digit.' },
    { name: 'second', description: 'numeric or 2-digit.' },
    { name: 'time-zone-name', description: 'short, long, shortOffset, longOffset, shortGeneric or longGeneric: names the zone beside the time.' },
    { name: 'time-zone', description: 'An IANA zone ("Europe/Paris", "UTC") instead of the reader\'s, for an event that happens in one place.' },
    { name: 'hour-cycle', description: "h23, h12, h11 or h24, instead of the language's." },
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
