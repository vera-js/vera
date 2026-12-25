/**
 * **`playback(element)` — play, pause, reverse and seek an element's motion from script.**
 *
 * ```js
 * import { playback } from '@verajs/motion/playback';
 * const card = playback(document.querySelector('.card'));
 * card.pause();
 * card.seek(0.5);
 * await card.play().finished;
 * ```
 *
 * **It creates no animation.** A played element is a CSS transition or a CSS animation whose state is one attribute
 * (`data-vm-on`), so playing and reversing write that attribute, and pausing and seeking go to the browser's own
 * animation of it (`getAnimations`). It holds no state but the rate, so any number of calls drive the one play. It
 * answers from the frame after an element's motion starts. An element with no motion, one scrubbed by scroll or a
 * pointer, and one that kinetics runs frame by frame have no animation to answer, so each call does nothing; `finished` still
 * waits for the play kinetics runs, by asking it. Under reduced motion nothing plays: `play` and `reverse` still write the
 * state, which shows once motion is allowed again.
 */
import { WAIT } from './events.js';
import type { MotionWaitDetail } from './types.js';

/** A play in the page's hands. Each call but `seek` goes on from where it is. */
export type Playback = {
  /** Play to the end, from where it is; from the start when it is at its end. */
  play(): Playback;
  /** Hold it where it is. A loop stays held until `play`: scrolling, a gate or motion allowed again does not start it. */
  pause(): Playback;
  /** Play back to the start, from where it is. */
  reverse(): Playback;
  /** Go to a place in the play, from 0 to 1, and hold there. In an endless loop, a place in one pass, its gap counted. */
  seek(progress: number): Playback;
  /** How fast it plays: 1 as written, 2 twice as fast. A number above 0. It holds for what is playing and for what these
   *  calls start; a play that scrolling starts later runs as written. */
  rate: number;
  /** Settles when nothing is left to play, or the element is gone; at once with no motion or under reduced motion. It never
   *  rejects. An endless loop settles when it is stopped. A way back turned round before it is done is still the same run,
   *  so it settles at the end of that; read it again for the next one. A loop held at its start has no run: at once. */
  readonly finished: Promise<void>;
};

const ON = 'data-vm-on';

/** Each element's one playback, so two calls answer one object and one rate. */
const known = new WeakMap<Element, Playback>();

/**
 * The motion's own animations on `element`, on the page's clock: its CSS animations by their name, which begins with the
 * element's rule name, and its transitions, which are all the motion's (the rule names the only properties that have one).
 */
const animationsOf = (element: Element): Animation[] => {
  const name = element.getAttribute('data-vm-motion');
  if (name === null) return [];
  /** An engine without `getAnimations` (a server's DOM, a test's) has none to answer. */
  return (element.getAnimations?.() ?? []).filter((animation) => animation.timeline === element.ownerDocument.timeline &&
    ((animation as CSSAnimation).animationName?.startsWith(name) ?? 'transitionProperty' in animation));
};

/** Set the played state and answer what it started; a transition begins only when the attribute changes. */
const turn = (element: Element, on: boolean): Animation[] => {
  element.toggleAttribute(ON, on);
  return animationsOf(element);
};

/** Whether the play driver runs this element: it marks what it starts, and nothing is written on any other. */
const isPlayed = (element: Element): boolean => element.hasAttribute('data-vm-armed') || element.hasAttribute(ON);

/** The ends of what a kinetics on the page plays on this element frame by frame, if one does (`events.ts` WAIT). */
const framesOf = (element: Element): Promise<void>[] => {
  const over: Promise<void>[] = [];
  const detail: MotionWaitDetail = { element, wait: (one) => void over.push(one) };
  element.dispatchEvent(new CustomEvent(WAIT, { composed: true, detail }));
  return over;
};

const isList = (animation: Animation): boolean => 'animationName' in animation;
const isEnded = (animation: Animation): boolean => animation.playState === 'finished';

/** The caller holds this element: `./keyframes` then starts a loop for nothing but `play`. Written whether or not an
 *  animation is there now, since a gate or reduced motion may bring one later. `./keyframes` makes it `start` where it
 *  rests a held loop at its start: no run is under way there. */
const HELD = 'data-vm-held';

/** The animations at the start of a play: the ones there are, or, for a transition that has ended or runs back, a new one. */
const begin = (element: Element): Animation[] => {
  const now = animationsOf(element);
  if (now.some(isList)) return now;
  for (const animation of turn(element, false)) animation.finish();
  return turn(element, true);
};

export const playback = (element: Element): Playback => {
  const held = known.get(element);
  if (held) return held;
  let rate = 1;
  const go = (animations: readonly Animation[]): void => {
    for (const animation of animations) {
      animation.playbackRate = Math.sign(animation.playbackRate) * rate;
      if (animation.playState === 'paused') animation.play();
    }
  };
  const made: Playback = {
    play() {
      element.removeAttribute(HELD);
      if (!isPlayed(element)) return made;
      const was = element.hasAttribute(ON);
      const now = turn(element, true);
      /** At its end: a list is still there, finished; a transition is gone. */
      if (was && now.every(isEnded)) {
        const again = begin(element);
        for (const animation of again) {
          animation.currentTime = 0;
          animation.play();
        }
        go(again);
      } else go(now);
      return made;
    },
    pause() {
      /** Written again as it is on one already held: `./keyframes` hears that too (a second pause on the way back). */
      if (isPlayed(element)) element.setAttribute(HELD, element.getAttribute(HELD) ?? '');
      for (const animation of animationsOf(element)) if (!isEnded(animation)) animation.pause();
      return made;
    },
    reverse() {
      if (!element.hasAttribute(ON)) return made;
      /** `./keyframes` plays a list back when it hears the attribute go, a moment from now; its own mark keeps the animation
       *  on the element until then. */
      if (animationsOf(element).some(isList)) element.setAttribute('data-vm-back', '');
      go(turn(element, false).filter((animation) => !isList(animation)));
      return made;
    },
    seek(progress) {
      if (!isPlayed(element)) return made;
      element.setAttribute(HELD, '');
      const place = Math.min(1, Math.max(0, progress));
      for (const animation of begin(element)) {
        const { delay = 0, duration, iterations } = animation.effect!.getComputedTiming();
        const endless = iterations === Infinity;
        const whole = (duration as number) * (endless ? 1 : iterations!);
        animation.pause();
        /** The end of an endless loop's pass is the beginning of its next, so its last place is just before that. */
        animation.currentTime = delay + (endless ? Math.min(whole * place, whole - 0.01) : whole * place);
      }
      return made;
    },
    get rate() {
      return rate;
    },
    set rate(next) {
      if (!(next > 0 && next < Infinity)) return;
      rate = next;
      for (const animation of animationsOf(element)) animation.playbackRate = Math.sign(animation.playbackRate) * rate;
    },
    get finished() {
      /** A turn-round ends one transition and begins another, so what is left is asked again until nothing is. */
      return (async () => {
        for (;;) {
          /** After what this task wrote has been heard (`reverse` on a list). */
          await undefined;
          /** Not yet so in the one frame after a gate opens on a held loop, before `./keyframes` has put it back: read then, it waits for `play`. */
          if (element.getAttribute(HELD) === 'start') return;
          const left: Promise<unknown>[] = framesOf(element);
          for (const animation of animationsOf(element)) if (!isEnded(animation)) left.push(animation.finished);
          if (!left.length) return;
          await Promise.allSettled(left);
        }
      })();
    },
  };
  known.set(element, made);
  return made;
};
