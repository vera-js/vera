/**
 * **`motionLite`: the reveal page's bundle at its smallest** — the host, the play-once driver and the presets in one
 * wire, with no scroll or pointer driver (`bundle.ts`):
 *
 *     wireDirectives([motionLite({ play: 0.6 })]);
 */
import { motionHost } from './host.js';
import { intersection } from './intersection.js';
import { presets } from './presets.js';
import type { MotionHostOptions, MotionKernelSeams } from '../types.js';
import type { MotionBundle } from './bundle.js';

/** The host first, so the driver finds it. */
const connect = (seams: MotionKernelSeams): void => {
  motionHost(seams);
  intersection(seams);
  presets(seams);
};

/** The kernel calls a connector with its seams, which carry the `_$seams$` mark; anything else is the host's options. */
export const motionLite = ((options: MotionHostOptions | MotionKernelSeams = {}): ((seams: MotionKernelSeams) => void) | void => {
  if ((options as MotionKernelSeams)._$seams$) return connect(options as MotionKernelSeams);
  motionHost(options as MotionHostOptions);
  return connect;
}) as MotionBundle;
