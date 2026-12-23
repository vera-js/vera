/**
 * **The engines go where `refreshTarget` says**: each content of `fixtures/refresh-contents.mjs` in a page of its own, as
 * a refresh written while that page is parsed. The frame's address after it moved is the engine's answer. All frames run
 * at once, so the file waits for one refresh and not for each. One content parts the engines (`RELOADS`).
 */
import { expect } from '@esm-bundle/chai';
import { refreshTarget } from '../../packages/shared-utils/dist/development/vera-shared-utils.js';
import { CONTENTS } from '../fixtures/refresh-contents.mjs';
import { ENGINE, ON } from './engine.js';

/**
 * The content the standard resolves to the base URL, an empty text after `url=`, and the engines that reload the page itself
 * instead. `refreshTarget` keeps the standard's answer: where the two differ, the base is the one that can be another site.
 */
const RELOADS = { '0;url=': ['Chromium', 'WebKit'] };

/** Longer than any content's delay (none reaches a second), and than a frame needs to load with thirty beside it. */
const WAIT = 5000;

/** Where a frame showing `content` went: a URL, or null when it did not move. A frame that has moved is taken away: one that refreshes to itself would go on. */
const engineTarget = (content) =>
  new Promise((answer) => {
    const frame = document.createElement('iframe');
    const src = new URL(`/tests/browser/fixtures/refresh.html?content=${encodeURIComponent(content)}`, location.href).href;
    let loads = 0;
    const end = (url) => {
      clearTimeout(timer);
      frame.remove();
      answer({ url, src, loads });
    };
    const timer = setTimeout(() => end(null), WAIT);
    frame.addEventListener('load', () => {
      const at = frame.contentWindow.location.href;
      /** The first load is the page itself, unless the refresh took it before it was done: then the address has changed. */
      if (++loads > 1 || at !== src) end(at);
    });
    frame.src = src;
    document.body.append(frame);
  });

describe('refreshTarget against the engine', function () {
  this.timeout(WAIT * 3);
  let answers;
  before(async () => {
    answers = await Promise.all(CONTENTS.map(([content]) => engineTarget(content)));
  });

  it('CONTROL: every page loaded, some moved and some stayed', () => {
    expect(answers.every((a) => a.loads > 0)).to.equal(true);
    expect(answers.filter((a) => a.url !== null).length).to.be.above(20);
    expect(answers.filter((a) => a.url === null).length).to.be.above(5);
  });

  CONTENTS.forEach(([content], i) =>
    it(`${JSON.stringify(content)}`, () => {
      const { url, src } = answers[i];
      const told = refreshTarget(content, { URL: src, baseURI: new URL('/tests/browser/refresh-base/', src).href });
      expect(ENGINE, ON).to.not.equal(null);
      const reloads = RELOADS[content]?.includes(ENGINE.name) === true;
      if (reloads) expect(told.href, 'CONTROL: told another place than itself').to.not.equal(src);
      expect(url, `${ON}: where the engine went`).to.equal(reloads ? src : told === null ? null : told.href);
    }),
  );
});
