/** A module of a modular page: it imports the kernel by its URL and wires a connector that contributes a seam.
 *  Loaded by tests/browser/kernel-loads-once.test.js, beside pack-b.js, which imports the SAME URL. */
import { wireDirectives } from '../../../../packages/directives/dist/development/vera-directives-kernel.js';

wireDirectives((seams) => { seams.contribute('from-pack-a', 'a'); });
