import type { ComponentDemo } from '@verajs/shared-types';

/** A picture drawn as SVG text, so the page needs no files: a numbered frame with fine lines, which shows a soft zoom. */
const picture = (n: number, wide: number, tall: number, hue: number): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${tall}"><rect width="100%" height="100%" fill="hsl(${hue} 40% 30%)"/>` +
      `<path d="M0 0L${wide} ${tall}M${wide} 0L0 ${tall}" stroke="#fff" stroke-width="1"/>` +
      `<text x="50%" y="50%" font-size="${tall / 4}" fill="#fff" text-anchor="middle" dominant-baseline="middle">${n}</text></svg>`,
  )}`;
const LINKS = [
  [1, 1600, 1000, 200],
  [2, 1000, 1600, 30],
  [3, 2400, 1200, 120],
]
  .map(([n, wide, tall, hue]) => `<a href="${picture(n!, wide!, tall!, hue!)}"><img src="${picture(n!, 160, 100, hue!)}" alt="Frame ${n}" width="160" height="100"></a>`)
  .join(' ');

/**
 * **<vera-lightbox>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const lightboxDemo = {
  ask: 'Open a picture, swipe, pinch and double tap on a phone; on a computer use the arrows, + and -, and Ctrl with the wheel. Judge the count as it turns, and where focus lands when it closes.',
  states: [
    { title: 'Three pictures', markup: `<vera-lightbox>${LINKS}</vera-lightbox>` },
    { title: 'In its own words, look none', markup: `<vera-lightbox data-vera-look="none" label="Frames" count-text="Frame {n}, {count} in all" close-text="Done">${LINKS}</vera-lightbox>` },
  ],
  interactive: [
    { part: 'viewer', how: 'Press a picture: the viewer is made at the first opening.' },
    { part: 'slides', how: 'Press a picture.' },
    { part: 'bar', how: 'Press a picture.' },
    { part: 'close', how: 'Press a picture.' },
    { part: 'previous', how: 'Press a picture.' },
    { part: 'next', how: 'Press a picture.' },
    { part: 'zoom', how: 'Press a picture.' },
    { part: 'count', how: 'Press a picture.' },
    { part: 'failed', how: 'Open a picture whose link is broken.' },
  ],
} as const satisfies ComponentDemo;
