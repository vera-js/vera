/**
 * **A real mouse step sent until the page heard it, and never again once any pointer event has arrived.**
 *
 * `sendMouse` hands the step to the launcher, which drives whichever page it holds; under a full run's load on Firefox a
 * drag's first move and press have reached no page at all (kanban's mouse-drag row, 2026-12-06 and 2026-12-11: the
 * page's own log of pointer events was empty), while the file alone passed 16 of 16 three times. Here a step goes out,
 * and the page's capture listener is given up to a second to hear its event type (`pointermove`, `pointerdown`,
 * `pointerup`); only a step that produced NOTHING is sent again, for up to `tries` rounds.
 *
 * A mouse is not a key: a second press can start a second drag and a second move changes a drag's path. So a resend is
 * refused once the page has heard any pointer event at all since the step began, of any type, and the answer is how many
 * of the step's own events the page heard, which a caller expects to be exactly 1. A step that never arrived fails as
 * that, not as the component's fault; one that arrived twice (a late first send landing after its wait, beside the
 * resend) fails loudly instead of acting twice unnoticed. The listeners go when the step ends, so the caller's own
 * claims (a single change at the release) must still be ones a duplicate would break.
 */
import { sendMouse } from '@web/test-runner-commands';
import { ever } from './until.js';

const HEARS = { move: 'pointermove', down: 'pointerdown', up: 'pointerup' };
const ANY = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];

/**
 * Sends `step` until `doc` heard it (see above) and answers how many of its events `doc` heard.
 *
 * @param {Document} doc the document whose capture listeners count the step's events
 * @param {{ type: 'move', position: [number, number] } | { type: 'down' | 'up' }} step a `sendMouse` step
 * @param {number} [tries] rounds before giving up
 * @returns {Promise<number>}
 */
export const mouseIn = async (doc, step, tries = 3) => {
  const own = HEARS[step.type];
  if (own === undefined) throw new TypeError(`mouseIn: no event is heard for a "${step.type}" step`);
  let seen = 0;
  let any = 0;
  const note = () => seen++;
  const count = () => any++;
  doc.addEventListener(own, note, true);
  for (const type of ANY) doc.addEventListener(type, count, true);
  try {
    for (let attempt = 0; attempt < tries && any === 0; attempt++) {
      await sendMouse(step);
      await ever(() => any > 0, 1000);
    }
    /** Something arrived: give the step's own event the rest of a second, without sending it again. */
    if (seen === 0 && any > 0) await ever(() => seen > 0, 1000);
  } finally {
    doc.removeEventListener(own, note, true);
    for (const type of ANY) doc.removeEventListener(type, count, true);
  }
  return seen;
};
