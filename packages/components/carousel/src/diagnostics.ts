/** **@vera-components/carousel's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'carousel-no-slides': () => [
    'holds no list of slides, so it does nothing.',
    'Write a <ul> or <ol> as its child, each <li> a slide, or mark another box data-vera-part="slides".',
  ],
  'carousel-no-pause': () => [
    'has autoplay and no pause button, so it does not play: what moves by itself needs a way to stop it (WCAG 2.2.2).',
    'Write <button type="button" data-vera-part="pause" hidden>Pause</button> in it, before the slides.',
  ],
  'carousel-no-name': () => [
    'has no name, so a screen reader does not say what it is a carousel of.',
    'Give it aria-label="Rooms", or aria-labelledby with the id of its heading.',
  ],
};
