/**
 * **Whether an engine acts on a `<meta http-equiv="refresh">` that script inserts with `innerHTML`**, which is how the
 * remote pack swaps a same-origin answer into the page. The meta is the page's own markup there (the server wrote it), so
 * Vera adds no check, and this row records what the engine does with it, so that risk is stated rather than assumed.
 * Each case runs in its own iframe, so a refresh navigates that frame and never the runner's page.
 */
import { expect } from '@esm-bundle/chai';
import { ENGINE, ON } from './engine.js';

/** An iframe whose document is `html`; resolves with it once loaded. */
const frame = (html) =>
  new Promise((loaded) => {
    const f = document.createElement('iframe');
    f.addEventListener('load', () => loaded(f), { once: true });
    f.srcdoc = html;
    document.body.append(f);
  });

/** Whether the frame loads again within `ms`: a refresh navigates it, which fires `load` once more. */
const navigates = (f, ms) =>
  new Promise((answer) => {
    const timer = setTimeout(() => answer(false), ms);
    f.addEventListener('load', () => (clearTimeout(timer), answer(true)), { once: true });
  });

it('CONTROL: a refresh in the frame\'s own markup navigates it', async () => {
  const f = await frame('<!doctype html><meta http-equiv="refresh" content="0;url=about:blank"><body>here</body>');
  /** The parsed refresh may already have fired before `load`: then the frame shows about:blank, else it loads again. */
  const moved = f.contentDocument?.body?.textContent !== 'here' || (await navigates(f, 3000));
  expect(moved, `${ON}: a parsed refresh navigates`).to.equal(true);
  f.remove();
});

/**
 * Measured (2026-12-20, Windows): all three engines navigate on a refresh inserted by `innerHTML`, the remote swap's own
 * write (Firefox 159 three runs of three), where a `content` written later onto a meta already in the page navigates in
 * Chromium and WebKit only. The expectation per engine is the measured answer; a change in any engine turns its row red.
 */
const EXPECTED = { Chromium: true, Firefox: true, WebKit: true };

it('a refresh inserted with innerHTML: navigates as this engine was measured to', async () => {
  const f = await frame('<!doctype html><body><div id="box"></div></body>');
  const moving = navigates(f, 3000);
  f.contentDocument.getElementById('box').innerHTML = '<meta http-equiv="refresh" content="0;url=about:blank">';
  const moved = await moving;
  expect(moved, `${ON}: an inserted refresh navigates: ${moved}, measured ${EXPECTED[ENGINE?.name]}`).to.equal(EXPECTED[ENGINE?.name]);
  f.remove();
});
