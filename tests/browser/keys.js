/**
 * **A key press that names where it stalled, and never lands in the next test** (2026-12-22). A key sent through the
 * test runner can take over 5 s to reach the page (WebKit on Windows, on main): the test then failed as a bare "Timeout
 * of 5000ms exceeded", and the late Space was typed into the NEXT test's search line, which failed for it too.
 *
 * `trackKeys(sendKeys)` answers the same `sendKeys`, and a `drain` for the file's `afterEach`:
 *
 * - a press not answered within `limit` fails, naming the stage it reached: no keydown on the page, a keydown with no
 *   keyup, or both with no answer from the runner. The limit is under the test's own 5 s, so the name is what is printed.
 *   It is one limit for all of a test's presses, their time added up: several slow ones can run out the test's 5 s
 *   with none of them past it, and a test the runner gave up on goes on sending its other keys. `drain` ends the count.
 *   A test that gives itself more than 5 s passes its own `limit`, from a `trackKeys` of its own;
 * - `drain` waits, up to the same limit, for every press still on its way. One that is still out then fails the
 *   hook, which stops the file: a later test cannot be trusted while a key may land in it.
 *
 * Nothing here retries a key or allows it more time than the test had. A key that goes to a frame's document reaches no
 * listener here, so the stage is only named on a failure, never required.
 *
 * Its limits: it names a stall, it does not explain one. `drain` is proven against planted stalls in node
 * (tests/browser-keys.test.mjs), not in a browser. What a test waits for besides its keys is not counted: slow keys and
 * a slow page can still pass the test's own 5 s together, and that prints the bare timeout.
 *
 * @param {(payload: object) => Promise<unknown>} send the runner's `sendKeys`
 * @param {{ target?: EventTarget, limit?: number, now?: () => number }} options
 */
export const trackKeys = (send, { target = globalThis, limit = 4000, now = () => performance.now() } = {}) => {
  const flying = new Set();
  /** This test's presses that were answered, and the time they took. */
  let answered = 0;
  let spent = 0;
  const within = async (promise, words, ms) => {
    let timer;
    try {
      return await Promise.race([promise, new Promise((_, reject) => (timer = setTimeout(() => reject(new Error(words())), ms)))]);
    } finally {
      clearTimeout(timer);
    }
  };
  const sendKeys = (payload) => {
    const seen = { keydown: 0, keyup: 0 };
    const note = (event) => seen[event.type]++;
    for (const type of Object.keys(seen)) target.addEventListener(type, note, true);
    const started = now();
    const sent = Promise.resolve(send(payload)).finally(() => {
      answered++;
      spent += now() - started;
      for (const type of Object.keys(seen)) target.removeEventListener(type, note, true);
      flying.delete(sent);
    });
    flying.add(sent);
    const stage = () =>
      seen.keydown === 0 ? 'no keydown reached the page' : seen.keyup < seen.keydown ? 'a keydown reached the page, its keyup did not' : 'its events reached the page, the runner did not answer';
    const left = Math.max(0, Math.round(limit - spent));
    const before = answered === 0 ? '' : ` (the ${answered} before it took ${Math.round(spent)} ms, and a test's keys have ${limit} ms in all)`;
    return within(sent, () => `sendKeys(${JSON.stringify(payload)}) stalled for ${left} ms: ${stage()}${before}`, left);
  };
  const drain = async () => {
    try {
      if (flying.size > 0) await within(Promise.allSettled([...flying]), () => `${flying.size} key press(es) still on their way after another ${limit} ms: a later test could receive them`, limit);
    } finally {
      answered = spent = 0;
    }
  };
  return { sendKeys, drain };
};
