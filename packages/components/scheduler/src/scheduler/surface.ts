import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-scheduler>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const schedulerSurface = {
  tag: "vera-scheduler",
  description: "A calendar of events over days the page writes, each with its list: a month, an agenda and the page's own views, with events moved by a drag, by keys and by a date field.",
  attributes: [],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [{ name: 'root', description: 'The element\'s one rendered part.' }],
  states: [],
  customStates: [],
  tokens: [],
} as const satisfies ComponentSurface;
