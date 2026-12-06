/**
 * **A real key pressed into another document (an iframe, a popped-out window), sent until that document saw it.**
 *
 * `sendKeys` types into whatever holds the top page's focus when the key goes out. On WebKit in CI a key meant for an
 * iframe has gone to the page around it, even with the focus asserted first (2026-12-05 and 2026-12-06: the file
 * browser's rename key and its grid's ArrowRight, light dismiss's Escape), so the row measured nothing. Here each round calls
 * `focus`, sends the key, and waits up to a second for the target document's own capture listener to see it, for up to
 * `tries` rounds. It is not held to `document.hasFocus()`, which a runner with several pages open may never grant.
 *
 * It answers how many times the document saw the key, and asserts nothing: a caller expects exactly 1, so a key that
 * never arrived fails as that, not as the page's fault, and a key that arrived twice (one round's key landing after its
 * one-second wait, as the next round's resend lands too) fails loudly instead of acting twice unnoticed. The count
 * covers only the window: the listener goes when the loop ends, so a resend that lands after that is not counted, and a
 * caller's next claim must still be one a second key would break (focus moved two places, a second call). A caller that
 * has another way out (a popped-out window the launcher cannot type into) reads 0 and takes it.
 */
import { sendKeys } from '@web/test-runner-commands';
import { ever } from './until.js';

/**
 * Presses `key` into `doc` and answers how many times `doc` saw it (see above).
 *
 * @param {Document} doc the document the key must reach; its capture-phase keydown listener counts it
 * @param {string} key a `sendKeys` press name, which is also the event's `key` (Enter, Escape, ArrowRight)
 * @param {() => unknown} focus run before every send; it puts the focus where the key must land (it may assert)
 * @param {number} [tries] rounds before giving up
 * @returns {Promise<number>}
 */
export const pressIn = async (doc, key, focus, tries = 3) => {
  let seen = 0;
  const note = (event) => {
    if (event.key === key) seen++;
  };
  doc.addEventListener('keydown', note, true);
  try {
    for (let attempt = 0; attempt < tries && seen === 0; attempt++) {
      await focus();
      await sendKeys({ press: key });
      await ever(() => seen > 0, 1000);
    }
  } finally {
    doc.removeEventListener('keydown', note, true);
  }
  return seen;
};
