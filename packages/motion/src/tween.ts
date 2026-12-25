/**
 * **`tween` — a number over time**, for what CSS cannot write: a counter's text, a canvas, a chart.
 *
 * ```js
 * import { tween } from '@verajs/motion/tween';
 * await tween(0, 1280, { duration: 1.2, ease: 'ease-out', onUpdate: (n) => { total.value = Math.round(n); } });
 * ```
 *
 * It holds no element and needs no kernel. The browser's own timing functions shape it: the ease is given to a
 * `KeyframeEffect` that has no target and never plays, and each frame asks it how far along the curve that moment is. So
 * it takes every word the `ease` of a motion value takes, `spring(0.3)` too, and carries no solver.
 */
import { diagnostic, warnUnknownOptions } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { TWEEN } from './options.js';
import { DEFAULT_EASE } from './host/compile.js';
import { spring } from './host/springs.js';

declare const __DEV__: boolean;

/** How a number goes to its end, and who is told on the way. */
export type TweenOptions = {
  /** Seconds, as `play` is. Default 0.6. */
  readonly duration?: number;
  /** A CSS timing function or `spring(0.3)`: the words a motion value's `ease` takes. */
  readonly ease?: string;
  /** Called once a frame with the number, and last with exactly `to`. */
  readonly onUpdate: (value: number) => void;
  /** Aborting stops it where it is. */
  readonly signal?: AbortSignal;
};

/** The curve as a function of time: an effect with no target, moved by hand and only ever asked its progress. */
const curve = (seconds: number, ease: string): ((ms: number) => number) => {
  const timing = { duration: seconds * 1000, fill: 'both' } as const;
  let effect: KeyframeEffect;
  try {
    effect = new KeyframeEffect(null, null, { ...timing, easing: spring(ease)?.resolved ?? ease });
  } catch {
    if (__DEV__) console.warn('%s', diagnostic('motion', 'tween()', 'motion-setting-easing', PROSE['motion-setting-easing']?.('ease')));
    effect = new KeyframeEffect(null, null, { ...timing, easing: DEFAULT_EASE });
  }
  const clock = new Animation(effect, null);
  return (ms) => {
    clock.currentTime = ms;
    return effect.getComputedTiming().progress ?? 1;
  };
};

/**
 * Run from `from` to `to`. The promise answers **true at the end and false when it was stopped**, by its signal or by
 * an `onUpdate` that threw (whose error is reported as any uncaught one is); it never rejects, so it can be left
 * unawaited. Under reduced motion, with no duration, or where the platform has no animations (a server), `onUpdate` gets `to`
 * once and that is all.
 */
export const tween = (from: number, to: number, options: TweenOptions): Promise<boolean> => {
  if (__DEV__) warnUnknownOptions('motion', 'tween()', options, TWEEN);
  const { duration = 0.6, ease = DEFAULT_EASE, onUpdate, signal } = options;
  return new Promise((resolve) => {
    let frame = 0;
    const end = (whole: boolean): void => {
      signal?.removeEventListener('abort', stop);
      resolve(whole);
    };
    const stop = (): void => {
      cancelAnimationFrame(frame);
      end(false);
    };
    /** Whether the caller took the value. */
    const tell = (value: number): boolean => {
      try {
        onUpdate(value);
        return true;
      } catch (error) {
        setTimeout(() => { throw error; });
        end(false);
        return false;
      }
    };
    if (signal?.aborted) return resolve(false);
    /** Asked for by the name it uses: `@verajs/ssr`'s DOM has frames and `matchMedia`, and no animations. */
    if (!(duration > 0) || typeof KeyframeEffect !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (tell(to)) end(true);
      return;
    }
    const at = curve(duration, ease);
    let began: number | undefined;
    const step = (now: number): void => {
      began ??= now;
      const ms = now - began;
      const done = ms >= duration * 1000;
      if (!tell(done ? to : from + (to - from) * at(ms))) return;
      /** An `onUpdate` that aborted its own signal has ended it already. */
      if (signal?.aborted) return;
      if (done) end(true);
      else frame = requestAnimationFrame(step);
    };
    signal?.addEventListener('abort', stop);
    frame = requestAnimationFrame(step);
  });
};
