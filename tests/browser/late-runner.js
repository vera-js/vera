/**
 * **A reading a late runner made void is said, and taken once more.** Between two inputs a loaded machine can be later than a time limit of the
 * component's (a short press held 603 ms, a whole gate on a laptop), and then something else is right: a held press repeats, a typed word is two, a
 * card opens under a pointer that only passed. The row then fails for the component's right answer, or passes having tested nothing.
 *
 * `heard` keeps when each input came to the page, by its event's own `timeStamp`, and `check` throws a `LateRunner` where two that follow each other
 * lie as far apart as the component's limit. A row calls it before its first assertion that the lateness could turn, or could make empty.
 * `readTwice` wraps the row: at a `VoidReading`, which a `LateRunner` is, it says so, clears the page as the file does, and reads once more, with a whole time of its own. A
 * second one fails the row, by name. Nothing else is tried twice: a failed assertion of the component's fails at once.
 *
 * A late runner is one cause. A row that finds another (the machine's clipboard written by a page tested beside it) throws a `VoidReading` with its own words.
 *
 * Its limits: `heard` measures the inputs and not the page. A handler that a busy page runs late can pass a component's timer with its keys in time.
 */
import { ON } from './engine.js';

export class VoidReading extends Error {
  name = 'VoidReading';
}
export class LateRunner extends VoidReading {
  name = 'LateRunner';
}

/**
 * @param {string} what the gesture, for the message
 * @param {number} limit ms, the component's own
 * @param {[EventTarget, string][]} sources the events that are the inputs: every one of them counts, in the order they come
 * @param {() => number} now the clock of `timeStamp`; planted in node
 */
export const heard = (what, limit, sources, now = () => performance.now()) => {
  const times = [];
  const note = (event) => times.push(event.timeStamp);
  for (const [target, type] of sources) target.addEventListener(type, note, true);
  const late = (ms) => new LateRunner(`${what}: ${Math.round(ms)} ms between two inputs, and the component's limit is ${limit} ms: void, not the component's`);
  return {
    /** A moment of the row's own that the limit runs from: something it opened. */
    mark: () => void times.push(now()),
    /** Ends the hearing. `count`: how many moments there must be, marks too; one that never came is late once the limit has passed. */
    check: (count) => {
      for (const [target, type] of sources) target.removeEventListener(type, note, true);
      const ends = times.length < count && times.length > 0 ? [...times, now()] : times;
      const widest = Math.max(0, ...ends.slice(1).map((time, i) => time - ends[i]));
      if (widest >= limit) throw late(widest);
      if (times.length !== count) throw new Error(`${what}: CONTROL: ${count} inputs were to be heard, and ${times.length} were`);
    },
  };
};

/**
 * @param {(this: Mocha.Context) => Promise<unknown>} body the row; it mounts what it reads, and throws a `VoidReading` where that says nothing of the component
 * @param {() => unknown} clear takes away what the first reading left, as the file does between two rows
 */
export const readTwice = (body, clear) =>
  async function () {
    try {
      await body.call(this);
    } catch (error) {
      if (!(error instanceof VoidReading)) throw error;
      console.log(`VOID READING in ${ON}, read once more: ${this.test.title}: ${error.message}`);
      await clear();
      /** Set again, a running test's time begins anew. */
      this.timeout(this.timeout());
      await body.call(this);
    }
  };
