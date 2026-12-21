/**
 * **`@verajs/motion/paint` — the paint vocabulary** (colors, gradients and the other paint-valued keys, blended by the
 * browser) for scroll elements: `wireDirectives([motionHost, scroll, paint])`, in any order. It hands its rows to the scroll
 * driver's runtime through the kernel (`host/vocabulary.ts`), so it carries no runtime of its own.
 */
import { paintRows } from './paint.js';
import { pack } from './host/vocabulary.js';

export const paint = pack({ rows: paintRows });
