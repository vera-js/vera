/**
 * **Undo after an edit that follows typing, as the user's own deletion gets it.** On Playwright's WebKit on a Mac
 * platform, a delete or a replacement that follows typing usually joins the typing's undo step, so one undo empties the
 * field instead of bringing the typed text back; it was seen both ways (1 run of 10 alone brought it back), and a pause
 * after typing does not close the step. Chromium and Firefox bring the typed text back. So a component's edit of typed
 * text promises what the user's own deletion gets in that engine: the typed text off macOS WebKit, either answer on it.
 * A served value (one the page wrote) is not this case and is held strictly on every engine by its own rows.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';

const ua = navigator.userAgent;
/**
 * Read from the platform, not the UA: Playwright's WebKit says Mac OS X in its UA on Windows too, but its
 * `navigator.platform` is "Win32" there (WebKit 27.2, measured 2026-12-05), so Windows WebKit stays strict.
 */
export const MAC_WEBKIT = /AppleWebKit/.test(ua) && !/Chrome/.test(ua) && navigator.platform.startsWith('Mac');

/** What undo brought back after an edit of `typed`, text just typed: `typed`, or on macOS WebKit either it or empty. */
export const expectUndoneAsOwnDeletion = (value, typed, message) => {
  expect([typed, ''], message).to.include(value);
  if (!MAC_WEBKIT) expect(value, message).to.equal(typed);
};

/**
 * The PIN: the user's OWN deletion of `typed` (select all, then Backspace, sent as keys), undone, in a plain field of
 * its own, of the same kind (`tag`) as the row's and undone by the same route (`undo`) as the row undoes, since the
 * joining of undo steps is the editing host's. Off macOS WebKit it must bring `typed` back, so a row's strictness
 * there rests on the engine's measured answer.
 */
export const pinOwnDeletionUndo = async (typed, { tag = 'input', undo = () => sendKeys({ press: 'ControlOrMeta+z' }) } = {}) => {
  const input = document.body.appendChild(document.createElement(tag));
  input.setAttribute('aria-label', 'pin');
  try {
    input.focus();
    await sendKeys({ type: typed });
    await sendKeys({ press: 'ControlOrMeta+a' });
    await sendKeys({ press: 'Backspace' });
    expect(input.value, 'PIN: CONTROL, the deletion happened').to.equal('');
    await undo();
    expectUndoneAsOwnDeletion(input.value, typed, `PIN: off macOS WebKit, the user's own deletion undoes back to "${typed}"`);
  } finally {
    input.remove();
  }
};
