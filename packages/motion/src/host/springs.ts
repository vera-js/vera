/**
 * **`springs` — `ease: 'spring'` and `ease: 'spring(0.3)'` for the lean host.** A spring is sampled once into a
 * `linear()` timing function, so the browser runs it like any other curve; an engine that cannot parse `linear()`
 * keeps the `ease-out` written before it. Opt-in: a page that names no spring never carries the sampler.
 */
import type { MotionKernelSeams } from '../types.js';
import { needsKernel } from './kernel.js';

/**
 * A spring as a `linear()` curve, or null for any other easing. The number is the bounce, from 0 (none) to just
 * under 1; bare `spring` is 0.25. Damped harmonic motion with a fixed decay, sampled at 16 points plus 16 more per
 * unit of bounce, rounded to four decimals with the sign-independent floor the server sampler uses.
 */
export const spring = (text: string): { readonly resolved: string; readonly fallback: string } | null => {
  const match = /^spring(?:\(\s*(0|0?\.\d+)\s*\))?$/.exec(text);
  if (!match) return null;
  const bounce = match[1] === undefined ? 0.25 : Number(match[1]);
  const zeta = Math.max(0.05, 1 - bounce);
  const decay = 7;
  const omegaD = (decay / zeta) * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
  const samples = 16 + Math.round(16 * bounce);
  const points: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = 1 - Math.exp(-decay * t) * (Math.cos(omegaD * t) + (decay / omegaD) * Math.sin(omegaD * t));
    points.push(String(Math.floor((i === samples ? 1 : x) * 1e4 + 0.5) / 1e4));
  }
  return { fallback: 'ease-out', resolved: `linear(${points.join(', ')})` };
};

/** **`springs` — wire it with the host: `wireDirectives([motionHost, intersection, springs])`.** */
export const springs = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  seams.contribute('motion-springs', spring);
};
