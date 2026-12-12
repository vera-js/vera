/**
 * **A real mouse step sent until the page heard it.**
 *
 * `sendMouse` hands the step to the launcher, which drives whichever page it holds; under a full run's load on Firefox a
 * drag's first move and press have reached no page at all (kanban's mouse-drag row, 2026-12-06 and 2026-12-11: the
 * page's own log of pointer events was empty), while the file alone passed 16 of 16 three times. Here a step goes out,
 * and the page's capture listener is given up to a second to hear the step's own event type (`pointermove`,
 * `pointerdown`, `pointerup`); a step whose own event did not arrive is sent again, for up to `tries` rounds.
 *
 * A mouse is not a key: a second press can start a second drag and a second move changes a drag's path. So the count
 * starts from zero at each step (an earlier step's events, already asserted once each, are not this step's), a resend
 * goes out only while this step's own event is unheard, and the answer is how many of them the page heard, which a
 * caller expects to be exactly 1: a step that never arrived fails as that, not as the component's fault, and one that
 * arrived twice (a late first send landing beside the resend) fails loudly instead of acting twice unnoticed. Other
 * pointer events heard during the step are counted too (`others`), for the caller's message: a late event of the
 * previous step shows there. The listeners go when the step ends, so the caller's own claims (a single change at the
 * release) must still be ones a duplicate would break.
 *
 * A move is ONE pointer move: `sendMouse` moves in a single step (Playwright's `steps` is 1, and nothing here passes
 * it). A move made of several steps would hear several `pointermove`s and must count its steps instead.
 */
import { sendMouse } from '@web/test-runner-commands';
import { ever } from './until.js';

const HEARS = { move: 'pointermove', down: 'pointerdown', up: 'pointerup' };
const POINTER = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];

/**
 * Sends `step` until `doc` heard its own event (see above).
 *
 * @param {Document} doc the document whose capture listeners count the step's events
 * @param {{ type: 'move', position: [number, number] } | { type: 'down' | 'up' }} step a `sendMouse` step
 * @param {number} [tries] rounds before giving up
 * @returns {Promise<{ seen: number, others: number, sent: number }>} the step's own events heard, other pointer events heard, sends made
 */
export const mouseIn = async (doc, step, tries = 3) => {
  const own = HEARS[step.type];
  if (own === undefined) throw new TypeError(`mouseIn: no event is heard for a "${step.type}" step`);
  let seen = 0;
  let others = 0;
  let sent = 0;
  const note = (event) => (event.type === own ? seen++ : others++);
  for (const type of POINTER) doc.addEventListener(type, note, true);
  try {
    while (sent < tries && seen === 0) {
      await sendMouse(step);
      sent++;
      await ever(() => seen > 0, 1000);
    }
  } finally {
    for (const type of POINTER) doc.removeEventListener(type, note, true);
  }
  return { seen, others, sent };
};
