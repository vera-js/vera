/** The second module of the page: the same kernel URL, and a connector that READS pack-a's seam, which it can only
 *  see when both modules reached one kernel. Loaded by tests/browser/kernel-loads-once.test.js. */
import { wireDirectives } from '../../../../packages/directives/dist/development/vera-directives-kernel.js';

export let readFromA;
wireDirectives((seams) => { readFromA = seams.seam('from-pack-a'); });
