import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-avatar>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const avatarSurface = {
  tag: "vera-avatar",
  description: "Wraps the author's own <img> and shows initials when the image is missing or fails to load, with a color from the name. The name is announced exactly once.",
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
