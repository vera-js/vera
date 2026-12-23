import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { MotionKernelSeams } from '../types.js';

/**
 * **Development only: a motion module says so when what wired it is not the kernel** (2026-12-23). The full
 * `@verajs/directives` hands a connector seams of its own, with no `contribute`, which every module here is wired by.
 * Production stops at that call (`split`, which makes none, is taken without a word and leaves the text whole);
 * unasked, development stopped earlier, over the grammar of a directive the page never wrote. Thrown, as there: the page
 * is wired wrong, and nothing later on it can work.
 */
export const needsKernel = (seams: MotionKernelSeams): void => {
  if (typeof seams.contribute !== 'function') throw new Error(diagnostic('motion', 'wireDirectives', 'motion-needs-kernel', PROSE['motion-needs-kernel']!()));
};
