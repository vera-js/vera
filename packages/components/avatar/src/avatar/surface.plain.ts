import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-avatar]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const avatarPlainSurface = {
  description: 'Your own element around a picture: initials and a color from the name while there is none to show, and a status dot.',
  attributes: [
    { name: 'data-vera-avatar', on: 'an element around an <img>, or with nothing in it', values: ['sm', 'lg'], description: 'Marks the avatar. Its value is the size; without one, the size is --vera-avatar-size.' },
    { name: 'data-vera-name', on: 'the avatar', description: "Whose it is: any text. Without it, the picture's alt." },
    { name: 'data-vera-shape', on: 'the avatar', values: ['circle', 'rounded', 'square'], description: 'The shape. Without it, --vera-avatar-radius, a circle.' },
    { name: 'data-vera-fallback-delay', on: 'the avatar', description: 'How long a picture may load before the initials show: a number of milliseconds. Without it nothing shows while it loads.' },
    { name: 'data-vera-status', on: 'the status', values: ['online', 'away', 'busy', 'offline'], description: 'What the dot says, by its color and shape. Without it, as online.' },
    { name: 'data-vera-look', on: 'the avatar, its <img> or its status', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [
    { name: 'fallback', description: 'The initials, or a person, there while there is no picture to show.' },
    { name: 'status', description: 'Yours: a dot at the corner, whose text a screen reader reads.' },
  ],
  states: [
    { on: 'the <img>', attribute: 'data-vera-avatar', values: ['loading', 'loaded', 'failed'] },
  ],
  tokens: ['--vera-accent', '--vera-avatar-bg', '--vera-avatar-fg', '--vera-avatar-radius', '--vera-avatar-size', '--vera-avatar-status', '--vera-danger', '--vera-fg-muted', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
