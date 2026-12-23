/**
 * **`@verajs/directives/poll`: a fetch that asks again on a rhythm.** An entry of its own, handed to the remote pack, so a
 * page that never polls does not load it.
 *
 * ```js
 * wireDirectives([expressions, interactions, remote({ poll })]);
 * ```
 * ```html
 * <ul id="thread" data-vd-fetch="{ url: '/thread/7', every: '30s 2m 5m', into: '#thread' }"></ul>
 * ```
 *
 * - **`every`**: the waits, in order. The first call comes after the first wait, since the page's own render is the first
 *   answer. An answer that differs from the last starts the rhythm again; the same one, or a failure, steps on.
 * - **The first answer has no other to differ from**: it is applied, and it steps on.
 * - **A tick that brings the last answer again leaves the page alone**: swapped in, the same markup would cost the reader
 *   their focus and their typing. The answer to a click is always applied.
 * - **It stops** while the page is hidden, while `when` is not true, and once there has been no input for `idle` (15
 *   minutes by default). Coming back starts the rhythm again, and asks at once if the first wait has passed.
 * - **GET only**: a request that changes something would change it again on every tick.
 */
import { cappedWait, catchUpWait, nextStep, rhythmOf, span } from './poll-rhythm.js';
import type { Poll } from './remote.js';

/** What a reader does with a page in front of them. */
const INPUT = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

export const poll: Poll = () => {
  /** What outlives an apply: a state change that turns `when` off must not lose the rhythm's place. */
  let asked = '';
  let step = 0;
  let last: string | undefined;
  let answeredAt = 0;
  let inputAt = Date.now();
  let isIdle = false;
  /** When the next call is due; null while it is stopped. */
  let due: number | null = null;

  return ({ element, context, cfg, method, href, call }) => {
    if (cfg['every'] === undefined) return undefined;
    const every = String(context.eval(cfg['every']));
    const rhythm = rhythmOf(every);
    if (!rhythm) {
      context.reject('fetch-bad-every', [every]);
      return undefined;
    }
    if (method !== 'GET') {
      context.reject('fetch-poll-method', [method]);
      return undefined;
    }
    const first = rhythm[0]!;
    const idle = cfg['idle'] === undefined ? '15m' : String(context.eval(cfg['idle']));
    const idleAfter = span(idle);
    if (idleAfter === null) context.reject('fetch-bad-idle', [idle]);
    const isWanted = cfg['when'] === undefined || !!context.eval(cfg['when']);

    const page = element.ownerDocument;
    const listening = new AbortController();
    const { signal } = listening;
    let isNews = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const isLive = (): boolean => isWanted && !page.hidden && !isIdle;
    const disarm = (): void => {
      clearTimeout(timer);
      due = null;
    };
    const arm = (wait: number, then: () => void = tick): void => {
      clearTimeout(timer);
      due = Date.now() + wait;
      timer = setTimeout(then, wait);
    };
    /** Armed again first: where the call is not made, or is aborted by the next apply, the same step is waited again. */
    const ask = (): void => {
      arm(rhythm[step]!);
      call();
    };
    const tick = (): void => {
      isIdle = Date.now() - inputAt >= (idleAfter ?? 9e5);
      if (isIdle) disarm();
      else ask();
    };
    /** Someone is back: quick checks again, and no idle test on the one that is overdue. */
    const comeBack = (): void => {
      step = 0;
      const wait = catchUpWait(Date.now() - answeredAt, first);
      arm(wait, wait ? tick : ask);
    };

    const asks = `${href} ${every}`;
    if (asks !== asked) {
      asked = asks;
      step = 0;
      last = undefined;
      answeredAt = Date.now();
      due = answeredAt + first;
    }
    if (!isLive()) disarm();
    else if (due === null) comeBack();
    else arm(Math.max(0, due - Date.now()));

    const heard = (): void => {
      inputAt = Date.now();
      if (isIdle) {
        isIdle = false;
        if (isLive()) comeBack();
      } else if (due !== null) {
        const wait = cappedWait(due - inputAt, first);
        if (wait !== null) arm(wait);
      }
    };
    for (const type of INPUT) page.addEventListener(type, heard, { capture: true, passive: true, signal });
    page.addEventListener('visibilitychange', () => { if (isLive()) comeBack(); else disarm(); }, { signal });

    return {
      answer: (body, isTick) => {
        /** Its apply is over, and `on: 'load'` aborts nothing: a tick's answer is for an address no longer asked. */
        if (signal.aborted) return isTick === true;
        const isSame = body === last;
        isNews = last !== undefined && !isSame;
        last = body;
        return isSame && isTick === true;
      },
      end: () => {
        if (signal.aborted) return;
        step = nextStep(step, isNews, rhythm.length);
        isNews = false;
        answeredAt = Date.now();
        if (isLive()) arm(rhythm[step]!);
      },
      stop: () => {
        clearTimeout(timer);
        listening.abort();
      },
    };
  };
};
export type { Poll } from './remote.js';
