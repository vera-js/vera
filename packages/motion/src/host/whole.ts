/**
 * **`motion`: the whole motion bundle in one wire** — the host, the play-once driver, the CSS scroll and pointer drivers
 * and the presets, the five a reveal page wires (`bundle.ts`):
 *
 *     wireDirectives([motion({ play: 0.6 })]);
 */
import { motionHost } from './host.js';
import { intersection } from './intersection.js';
import { pointer } from './pointer.js';
import { presets } from './presets.js';
import { scroll } from './scroll.js';
import type { MotionHostOptions, MotionKernelSeams } from '../types.js';
import type { MotionBundle } from './bundle.js';

/** The host first, so each driver finds it, then the parts in the order a page lists them. */
const connect = (seams: MotionKernelSeams): void => {
  motionHost(seams);
  intersection(seams);
  scroll(seams);
  pointer(seams);
  presets(seams);
};

/** The kernel calls a connector with its seams, which carry the `_$seams$` mark; anything else is the host's options. */
export const motion = ((options: MotionHostOptions | MotionKernelSeams = {}): ((seams: MotionKernelSeams) => void) | void => {
  if ((options as MotionKernelSeams)._$seams$) return connect(options as MotionKernelSeams);
  motionHost(options as MotionHostOptions);
  return connect;
}) as MotionBundle;
