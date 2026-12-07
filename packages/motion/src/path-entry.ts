/**
 * **`@verajs/motion/path` — motion along a path** (`offset-path` from a selector) for scroll elements:
 * `wireDirectives([motion, scroll, path])`, in any order. It hands its rows to the scroll driver's runtime through the
 * kernel (`host/vocabulary.ts`), so it carries no runtime of its own.
 */
import { pathRows } from './path.js';
import { pack } from './host/vocabulary.js';

export const path = pack({ rows: pathRows });
