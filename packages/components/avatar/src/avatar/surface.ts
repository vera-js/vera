import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-avatar>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const avatarSurface = {
  tag: 'vera-avatar',
  description:
    "Wraps the author's own <img>, which it never makes, moves or copies, and shows initials in a color from the name when there is no picture or it fails to load, including one that failed before the script ran. The name is announced exactly once: by the <img>'s alt when it has one, else by the fallback. The <img> carries data-vera-avatar, valued loading, loaded or failed, while it is served.",
  attributes: [
    {
      name: 'name',
      description:
        "Whose avatar it is: the initials and the color come from it, else from the <img>'s alt. Announced only when there is no alt to speak. Observed.",
    },
    { name: 'fallback-delay', description: 'Milliseconds a picture may load before the fallback shows over it, until it loads or fails. Absent, nothing shows while it loads.' },
    { name: 'scale', description: 'sm (0.8 of the size) or lg (1.4 of it); any other value, or none, is the size itself. Read by CSS alone.' },
    { name: 'shape', description: 'circle, rounded (--vera-radius) or square; none is --vera-avatar-radius, a circle by default. Read by CSS alone.' },
    { name: 'data-vera-look', description: '"none" on the host drops the look; on the <img> or the status, that node\'s alone. Read by CSS alone.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'fallback', description: 'The initials, or a person when there is no name, rendered only while there is no picture to show. aria-hidden, or role="img" with the name when no alt speaks.' },
    { name: 'status', description: "The author's own child of the host: a dot at the corner, whose text is hidden by the look and read by a screen reader." },
  ],
  states: [{ on: 'status', attribute: 'data-status', values: ['online', 'away', 'busy', 'offline'] }],
  customStates: [],
  tokens: [
    '--vera-accent',
    '--vera-avatar-bg',
    '--vera-avatar-fg',
    '--vera-avatar-radius',
    '--vera-avatar-size',
    '--vera-avatar-status',
    '--vera-danger',
    '--vera-fg-muted',
    '--vera-hover',
    '--vera-radius',
    '--vera-surface',
  ],
} as const satisfies ComponentSurface;
