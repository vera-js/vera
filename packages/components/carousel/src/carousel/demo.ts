import type { ComponentDemo } from '@verajs/shared-types';

const SLIDES = '<ul><li>One</li><li><a href="#two">Two</a></li><li>Three</li><li>Four</li></ul>';
const BUTTONS = '<button type="button" data-vera-part="previous" hidden>Previous</button> <button type="button" data-vera-part="next" hidden>Next</button>';

/**
 * **<vera-carousel>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const carouselDemo = {
  ask: 'Swipe, scroll, press the buttons fast, and Tab through it. Judge whether the end is clear, and the dots: the current one is longer too. Let the one that plays run, rest the pointer on it, and pause it.',
  states: [
    { title: 'One at a time, with dots', markup: `<vera-carousel aria-label="One at a time">${SLIDES}${BUTTONS}<div data-vera-part="pages"></div></vera-carousel>` },
    {
      title: 'Two and a half in view, rewinding, with its own words',
      markup: `<vera-carousel aria-label="Several" rewind page-label="Screen {n} of {count}" style="--vera-carousel-slide:40%;--vera-carousel-gap:8px">${SLIDES}${BUTTONS}</vera-carousel>`,
    },
    {
      title: 'Playing by itself, with a pause button',
      note: 'Stops for good once you move it; not at all under reduced motion',
      markup: `<vera-carousel aria-label="Playing" autoplay="4000"><button type="button" data-vera-part="pause" hidden>Pause</button>${SLIDES}${BUTTONS}<div data-vera-part="pages"></div></vera-carousel>`,
    },
    { title: 'Look none, the slides in a box of another kind', markup: `<vera-carousel aria-label="Plain" data-vera-look="none"><div data-vera-part="slides"><p>One</p><p>Two</p></div>${BUTTONS}<div data-vera-part="pages"></div></vera-carousel>` },
  ],
  interactive: [{ part: 'page', how: 'Open the page in a browser: there is one for each screen of slides, so none before there is a layout.' }],
} as const satisfies ComponentDemo;
