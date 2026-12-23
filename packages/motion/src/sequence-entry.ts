/**
 * **`@verajs/motion/sequence` — an image sequence drawn by scroll** (a canvas frame per progress step) for scroll
 * elements: `wireDirectives([motionHost, scroll, sequence])`, or `sequence({ allowedOrigins })`, in any order. It hands its
 * rows, and its drawer under the name the attribute uses (`function: 'sequence'`), to the scroll driver's runtime
 * through the kernel (`host/vocabulary.ts`).
 *
 * Bare or called, the same dual every optional-options module takes: the kernel calls a connector with its seams,
 * which carry the `_$seams$` mark; an author calls it with options.
 * The two calls are typed apart, as `motionHost`'s are (`host/host.ts` MotionHost), so a strict project wires either.
 */
import { warnUnknownOptions } from '@verajs/shared-utils';
import { SEQUENCE } from './options.js';
import { sequenceModule } from './sequence.js';
import type { SequenceOptions } from './sequence.js';
import { pack } from './host/vocabulary.js';
import type { MotionKernelSeams } from './types.js';

declare const __DEV__: boolean;

const connector = (options?: SequenceOptions) => {
  const { rows, tick } = sequenceModule(options);
  return pack({ rows, functions: { sequence: tick } });
};

export const sequence = ((options: SequenceOptions | MotionKernelSeams = {}): ((seams: MotionKernelSeams) => void) | void => {
  if ((options as MotionKernelSeams)._$seams$) return connector()(options as MotionKernelSeams);
  if (__DEV__) warnUnknownOptions('motion', 'sequence()', options, SEQUENCE);
  return connector(options as SequenceOptions);
}) as MotionSequence;

type MotionSequence = {
  (options?: SequenceOptions): (seams: MotionKernelSeams) => void;
  (seams: MotionKernelSeams): void;
};
export type { SequenceOptions };
