import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-relative-time>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const relativeTimeSurface = {
  tag: 'vera-relative-time',
  description:
    "Keeps the text of the author's own <time datetime> as \"3 hours ago\" or \"in 3 hours\", in the language around it, and as the date past a threshold. Every one on a page shares one timer, set for the nearest change and stopped while the page is hidden. With no script, and from a server, the author's own text shows.",
  attributes: [
    { name: 'threshold', description: 'Days from now, either way, after which the date shows instead. Default 30; "0" is always the date, "Infinity" never. Followed.' },
    { name: 'with-title', description: "Present: the full date is the <time>'s title, unless it has its own. Pointer users alone can be sure of reading it. Followed." },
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
