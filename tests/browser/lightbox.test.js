/**
 * **<vera-lightbox> in the three engines**: a plain click opens the viewer and a modified one is the browser's; only the shown
 * picture and its neighbors load; the count turns as the list passes halfway, before the snap ends; keys move and zoom; a
 * failed picture says so; and closing gives focus to the link of the picture last seen. The pinch, and a pinch begun mid-swipe,
 * are read by hand on a phone (no engine here gives two real fingers).
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/lightbox/dist/development/vera-lightbox.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

/** A picture as SVG text: no file to fetch, and a size of its own. */
const svg = (n) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><text y="250">${n}</text></svg>`)}`;
const BROKEN = new URL(`/missing-${Math.random()}.png`, location.href).href;

let box;
let host;
let changes;
const links = () => [...host.querySelectorAll(':scope > a')];
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const viewer = () => part('viewer');
const slides = () => [...part('slides').children];
const place = async (hrefs = [svg(1), svg(2), svg(3)]) => {
  box.innerHTML = `<vera-lightbox>${hrefs.map((href, i) => `<a href="${href}"><img alt="Picture ${i + 1}" width="40" height="25" src="${svg(i + 1)}"></a>`).join('')}</vera-lightbox>`;
  host = box.firstElementChild;
  await until(() => host.hasAttribute('data-vera-lightbox'), 'the host to be served', 4000);
};
const open = async (n = 0) => {
  links()[n].click();
  await until(() => viewer()?.open === true, 'the viewer to open', 4000);
};
beforeEach(() => {
  changes = [];
  box = document.body.appendChild(document.createElement('div'));
  box.addEventListener('lightboxchange', (event) => changes.push(event.detail.index));
});
afterEach(() => {
  if (viewer()?.open) viewer().close();
  box.remove();
});

describe('vera-lightbox', () => {
  it('a plain click opens the viewer, modal, on its picture (CONTROL: a click with Ctrl is the browser\'s)', async () => {
    await place();
    let left = null;
    host.addEventListener('click', (event) => (left = event.defaultPrevented), { once: true });
    links()[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(left, `${ON}: a Ctrl click is left alone`).to.equal(false);
    expect(viewer(), 'no viewer').to.equal(null);
    await open(1);
    expect(viewer().matches(':modal'), ON).to.equal(true);
    expect(part('count').textContent).to.equal('2 of 3');
    expect(slides()[1].querySelector('img').alt).to.equal('Picture 2');
  });

  it("the buttons' words are read at each opening, as the README says (CONTROL: the first ones)", async () => {
    await place();
    await open();
    const words = () => ['close', 'previous', 'next', 'zoom'].map((name) => part(name).textContent);
    expect(words(), 'CONTROL').to.deep.equal(['Close', 'Previous', 'Next', 'Zoom']);
    viewer().close();
    for (const [name, text] of [['close', 'Cerrar'], ['next', 'Siguiente'], ['zoom', 'Ampliar']]) host.setAttribute(`${name}-text`, text);
    await open(1);
    expect(words(), ON).to.deep.equal(['Cerrar', 'Previous', 'Siguiente', 'Ampliar']);
  });

  it("a caption is the figure's figcaption, else the link's title, and describes the picture (CONTROL: a figure around the whole element is not one)", async () => {
    box.innerHTML = `<figure><vera-lightbox>
      <figure><a href="${svg(1)}"><img alt="One" src="${svg(1)}"></a><figcaption> The  harbor <b>at dawn</b> </figcaption></figure>
      <a href="${svg(2)}" title="A boat"><img alt="Two" src="${svg(2)}"></a>
      <a href="${svg(3)}" title="Three"><img alt="Three" src="${svg(3)}"></a>
      <a href="${svg(4)}"><img alt="Four" src="${svg(4)}"></a>
      <figure><a href="${svg(5)}" title="A fifth"><img alt="Five" src="${svg(5)}"></a><figcaption> </figcaption></figure>
    </vera-lightbox><figcaption>The whole gallery</figcaption></figure>`;
    host = box.querySelector('vera-lightbox');
    await until(() => host.hasAttribute('data-vera-lightbox'), 'the host to be served', 4000);
    await open(0);
    const caption = (n) => slides()[n].querySelector('[data-vera-part="caption"]');
    expect(caption(0)?.textContent, `${ON}: the figcaption, as text`).to.equal('The harbor at dawn');
    expect(caption(1)?.textContent, 'the title').to.equal('A boat');
    expect(caption(3), 'CONTROL: none, and not the gallery\'s').to.equal(null);
    expect(caption(4)?.textContent, 'an empty figcaption leaves the title').to.equal('A fifth');
    const img = slides()[1].querySelector('img');
    expect(document.getElementById(img.getAttribute('aria-describedby'))).to.equal(caption(1));
    expect(slides()[2].querySelector('img').hasAttribute('aria-describedby'), 'a caption that says what the alt says describes nothing').to.equal(false);
    expect(caption(0).getBoundingClientRect().bottom, 'at the foot of its slide').to.be.closeTo(slides()[0].getBoundingClientRect().bottom, 1);
  });

  it('Ctrl with the wheel zooms by a line as by its pixels (CONTROL: one pixel does not zoom)', async () => {
    await place();
    const wheel = async (deltaY, deltaMode) => {
      if (viewer()?.open) viewer().close();
      await open(0);
      slides()[0].querySelector('img').dispatchEvent(new WheelEvent('wheel', { deltaY, deltaMode, ctrlKey: true, bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return part('zoom').getAttribute('aria-pressed');
    };
    expect(await wheel(-1, 0), `${ON}: CONTROL, one pixel`).to.equal('false');
    expect(await wheel(-1, 1), 'one line, as Firefox reports a notch').to.equal('true');
    expect(await wheel(-16, 0), 'its pixels').to.equal('true');
  });

  it("the page's actions: cloned into the bar, told with the picture, a download link follows it (CONTROL: a disabled one tells nothing)", async () => {
    box.innerHTML = `<vera-lightbox>${[1, 2].map((n) => `<a href="${svg(n)}"><img alt="P${n}" src="${svg(n)}"></a>`).join('')}
      <template data-vera-part="actions"><a data-vera-href="picture" download value="save">Save</a><button type="button">Share</button><button type="button" value="off" aria-disabled="true">Off</button></template>
    </vera-lightbox>`;
    host = box.firstElementChild;
    await until(() => host.hasAttribute('data-vera-lightbox'), 'the host to be served', 4000);
    expect(host.index, `${ON}: closed`).to.equal(-1);
    const told = [];
    host.addEventListener('lightboxaction', (event) => told.push([event.detail.value, event.detail.index, event.detail.item === links()[event.detail.index]]));
    await open(1);
    expect(host.index).to.equal(1);
    const [save, share, off] = part('bar').querySelectorAll('[data-vera-part="action"]');
    expect(save.getAttribute('href'), 'the shown picture\'s').to.equal(links()[1].getAttribute('href'));
    save.addEventListener('click', (event) => event.preventDefault(), { once: true });
    save.click();
    share.click();
    off.click();
    expect(told).to.deep.equal([['save', 1, true], ['Share', 1, true]]);
    await sendKeys({ press: 'ArrowLeft' });
    await until(() => host.index === 0, 'the first picture', 4000);
    expect(save.getAttribute('href'), 'follows the picture').to.equal(links()[0].getAttribute('href'));
    expect(host.querySelector(':scope > template').content.children.length, 'the template is left as written').to.equal(3);
  });

  it('only the picture shown and its neighbors load', async () => {
    await place([svg(1), svg(2), svg(3), svg(4)]);
    await open(0);
    expect(slides().map((slide) => slide.querySelector('img').getAttribute('src') !== null)).to.deep.equal([true, true, false, false]);
  });

  it('the count turns as the list passes halfway, before the snap ends', async () => {
    await place();
    await open(0);
    const list = part('slides');
    list.style.scrollSnapType = 'none';
    list.scrollLeft = list.clientWidth * 0.4;
    await until(() => Math.abs(list.scrollLeft - list.clientWidth * 0.4) < 2, 'the list to move', 2000);
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    expect(part('count').textContent, `${ON}: CONTROL, short of halfway`).to.equal('1 of 3');
    list.scrollLeft = list.clientWidth * 0.6;
    await until(() => part('count').textContent === '2 of 3', 'the count to turn at halfway', 2000);
  });

  /**
   * A picture is dragged by the engine itself unless something stops it, and WebKit ends such a drag with neither
   * `pointerup` nor `pointercancel`: the pointer would stay down for the viewer, and the picture follow a mouse with no button held.
   */
  it('the mouse pulls a zoomed picture up to its release and no further, and one pulled before the zoom is let go too', async () => {
    await place();
    await open();
    const picture = () => slides()[0].querySelector('img');
    await until(() => picture().naturalWidth > 0, 'the picture', 4000);
    const where = () => new DOMMatrixReadOnly(getComputedStyle(picture()).transform).e;
    const zoomIn = async () => {
      await sendKeys({ press: '+' });
      await until(() => part('zoom').getAttribute('aria-pressed') === 'true', 'the zoom', 2000);
      await frames(2);
    };
    const [x, y] = [Math.round(innerWidth / 2), Math.round(innerHeight / 2)];
    const pull = async (by) => {
      await sendMouse({ type: 'move', position: [x, y] });
      await sendMouse({ type: 'down' });
      for (const part of [0.2, 0.5, 1]) {
        await sendMouse({ type: 'move', position: [x + Math.round(by * part), y] });
        await frames();
      }
      await sendMouse({ type: 'up' });
      await frames(2);
    };
    const wander = async () => {
      for (const to of [x - 30, x + 20]) {
        await sendMouse({ type: 'move', position: [to, y] });
        await frames();
      }
    };
    await pull(24);
    await zoomIn();
    const was = where();
    await wander();
    expect(where(), `${ON}: pulled before the zoom, no button held`).to.equal(was);
    await pull(24);
    expect(Math.round(where() - was), `${ON}: pulled`).to.equal(24);
    await wander();
    expect(Math.round(where() - was), `${ON}: after the release, no button held`).to.equal(24);
  });

  it('the arrow keys move between pictures, + and - zoom, and the change is told once it settles', async () => {
    await place();
    await open(0);
    part('close').focus();
    await sendKeys({ press: 'ArrowRight' });
    await until(() => changes.length === 1, 'lightboxchange', 4000);
    expect(changes).to.deep.equal([1]);
    expect(part('count').textContent).to.equal('2 of 3');
    await sendKeys({ press: '+' });
    await until(() => part('zoom').getAttribute('aria-pressed') === 'true', 'the zoom', 2000);
    expect(slides()[1].querySelector('img').style.transform).to.match(/scale\(1\.5\)/);
    await sendKeys({ press: '-' });
    await until(() => part('zoom').getAttribute('aria-pressed') === 'false', 'the zoom out', 2000);
  });

  it('opens with the focus on its close button, Tab goes through the buttons and never to the list, and the keys work after a press on a picture (CONTROL: Tab leaves the close button)', async () => {
    await place();
    links()[0].focus();
    await sendKeys({ press: 'Enter' });
    await until(() => viewer()?.open === true, 'the viewer to open', 4000);
    const at = () => document.activeElement?.getAttribute('data-vera-part') ?? document.activeElement?.localName;
    expect(at(), `${ON}: at the opening`).to.equal('close');
    /** Once round, and the browser's own bar or the page between the last and the first. */
    const stops = [];
    for (let k = 0; k < 8; k++) {
      await sendKeys({ press: 'Tab' });
      stops.push(at());
    }
    expect(stops.slice(0, 3), `${ON}: CONTROL`).to.deep.equal(['previous', 'next', 'zoom']);
    expect(stops.filter((name) => name === 'slides'), `${ON}: ${stops}`).to.deep.equal([]);
    const { left, top, width, height } = slides()[0].getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
    await sendKeys({ press: 'End' });
    await until(() => changes.length === 1, () => `${ON}: a change after End, with the focus on ${at()}`, 4000);
    expect([changes, part('count').textContent], ON).to.deep.equal([[2], '3 of 3']);
  });

  /** The presses come in one task, so all but the first are made before the list has reached a picture, however fast the engine slides. */
  const FIVE = [1, 2, 3, 4, 5].map(svg);
  const key = (name) => part('close').dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const rests = async (n, why) => {
    const list = part('slides');
    await until(() => Math.abs(list.scrollLeft - n * list.clientWidth) < 2 && part('previous').getAttribute('aria-disabled') === String(n === 0) && part('next').getAttribute('aria-disabled') === String(n === slides().length - 1), () => `${ON}, ${why}: rest on ${n}, at ${list.scrollLeft / list.clientWidth}`, 4000);
    /** An end told late, or a second one, would come now. */
    await frames(12);
    expect(part('count').textContent, `${ON}, ${why}`).to.equal(`${n + 1} of ${slides().length}`);
  };

  it('every press of a key or a button counts while the list still slides, and one change is told, at its rest (CONTROL: one press is one picture)', async () => {
    await place(FIVE);
    await open(0);
    key('ArrowRight');
    await until(() => changes.length === 1, 'the first change', 4000);
    await rests(1, 'CONTROL, one key');
    expect(changes, `${ON}: CONTROL`).to.deep.equal([1]);
    key('ArrowRight');
    key('ArrowRight');
    await until(() => changes.length > 1, 'the second change', 4000);
    await rests(3, 'two keys');
    expect(changes, `${ON}: two keys`).to.deep.equal([1, 3]);
    part('previous').click();
    part('previous').click();
    await until(() => changes.length > 2, 'the third change', 4000);
    await rests(1, 'two clicks');
    expect(changes, `${ON}: two clicks`).to.deep.equal([1, 3, 1]);
  });

  it('a press halfway through a slide goes on from the picture it slides to', async () => {
    await place(FIVE);
    await open(0);
    part('next').click();
    await until(() => part('count').textContent === '2 of 5', 'the count to turn', 4000);
    part('next').click();
    await until(() => changes.includes(2), () => `${ON}: the third picture, told ${changes}`, 4000);
    await rests(2, 'a press halfway');
  });

  it('there and back in one slide ends where it began, and more presses than pictures stop at the last', async () => {
    await place(FIVE);
    await open(0);
    key('ArrowRight');
    key('ArrowLeft');
    await rests(0, 'there and back');
    expect(changes, `${ON}: there and back`).to.deep.equal([]);
    for (let n = 0; n < 9; n++) key('ArrowRight');
    await until(() => changes.length > 0, 'the change', 4000);
    await rests(4, 'nine keys');
    expect(changes, `${ON}: nine keys`).to.deep.equal([4]);
    key('ArrowLeft');
    await until(() => changes.length > 1, 'the change back', 4000);
    await rests(3, 'one back from the last');
  });

  /**
   * The finger is an event of ours, so no engine stops the slide for it as a real one does: the row puts the list on the second picture itself.
   * The key back comes before the engine tells that scroll: from the first picture it goes nowhere, from the End still aimed at it would go to the fourth.
   */
  it('a finger or the wheel on the list takes over from a press: the next one does not go on from its picture', async () => {
    const touch = (type) => new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch' });
    for (const name of ['finger', 'wheel']) {
      changes.length = 0;
      await place(FIVE);
      await open(0);
      const list = part('slides');
      key('End');
      list.dispatchEvent(name === 'finger' ? touch('pointerdown') : new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: 1 }));
      list.scrollTo({ left: list.clientWidth, behavior: 'instant' });
      key('ArrowLeft');
      if (name === 'finger') list.dispatchEvent(touch('pointerup'));
      await until(() => changes.length > 0, `the change after the ${name}`, 4000);
      await rests(1, name);
      key('ArrowRight');
      await until(() => changes.length > 1, `the change after the ${name}, one key on`, 4000);
      await rests(2, `${name}, one key on`);
      expect(changes, `${ON}: ${name}`).to.deep.equal([1, 2]);
    }
  });

  /** The lift and the key come within the swipe's own scroll event, so before the engine can tell its end: once told, the picture in frame is the one shown. */
  it("a press during a hand's own swipe goes on from the picture in frame, the one the count shows", async () => {
    await place(FIVE);
    await open(0);
    const list = part('slides');
    const touch = (type) => new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch' });
    list.style.scrollSnapType = 'none';
    list.dispatchEvent(touch('pointerdown'));
    let shown = '';
    list.addEventListener(
      'scroll',
      () => {
        shown = `${part('count').textContent}, told ${changes}`;
        list.dispatchEvent(touch('pointerup'));
        key('ArrowRight');
      },
      { once: true },
    );
    list.scrollTo({ left: list.clientWidth * 0.6, behavior: 'instant' });
    await until(() => shown !== '', 'the swipe', 4000);
    expect(shown, `${ON}: CONTROL, the second picture in frame and nothing told`).to.equal('2 of 5, told ');
    await rests(2, 'a press in a swipe');
  });

  it('closed in a slide and opened at another picture, it steps from that one', async () => {
    await place(FIVE);
    await open(0);
    key('End');
    viewer().close();
    host.open(1);
    key('ArrowRight');
    await until(() => changes.length > 0, 'the change', 4000);
    await rests(2, 'opened again');
    expect(changes, ON).to.deep.equal([2]);
  });

  it('with less motion there is no slide, and every press counts the same', async () => {
    const own = window.matchMedia;
    window.matchMedia = (query) => (query.includes('prefers-reduced-motion') ? { matches: true } : own.call(window, query));
    try {
      await place(FIVE);
      await open(0);
      key('ArrowRight');
      key('ArrowRight');
      key('ArrowRight');
      key('ArrowLeft');
      expect(Math.round(part('slides').scrollLeft / part('slides').clientWidth), `${ON}: CONTROL, no slide`).to.equal(2);
      await until(() => changes.length > 0, 'the change', 4000);
      await rests(2, 'less motion');
      expect(changes, ON).to.deep.equal([2]);
    } finally {
      window.matchMedia = own;
    }
  });

  it('a snap that ends under a finger lands at the lift: told once, and the buttons follow (CONTROL: none before the lift)', async function () {
    /** The order needs the engine's own end: a timer's end could come after the lift, which a snap with no hand on it covers. */
    if (!('onscrollend' in window)) return this.skip();
    await place();
    await open(0);
    const list = part('slides');
    const at = list.getBoundingClientRect();
    const down = { bubbles: true, pointerId: 7, isPrimary: true, clientX: at.left + 10, clientY: at.top + 10 };
    list.dispatchEvent(new PointerEvent('pointerdown', down));
    const ended = new Promise((resolve) => list.addEventListener('scrollend', resolve, { once: true }));
    list.scrollTo({ left: list.clientWidth, behavior: 'instant' });
    await ended;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(changes, `${ON}: CONTROL, nothing told while the finger is down`).to.deep.equal([]);
    list.dispatchEvent(new PointerEvent('pointerup', down));
    expect(changes, ON).to.deep.equal([1]);
    expect(part('previous').getAttribute('aria-disabled')).to.equal('false');
    expect(part('count').textContent).to.equal('2 of 3');
  });

  it('closing gives focus to the link of the picture last seen', async () => {
    await place();
    await open(0);
    part('next').click();
    await until(() => changes.length === 1, 'the move', 4000);
    await sendKeys({ press: 'Escape' });
    await until(() => viewer().open === false, 'the close', 2000);
    expect(document.activeElement, ON).to.equal(links()[1]);
  });

  it('look none: the bar is in the window and is what a press there meets, and a caption stands clear of it (CONTROL: with the look too)', async () => {
    for (const look of ['', 'none']) {
      await place();
      if (look !== '') host.dataset.veraLook = look;
      links()[0].title = 'A caption';
      await open(0);
      const { scrollTop } = viewer();
      expect(scrollTop, `${ON}, ${look}: the viewer is not scrolled to its bar`).to.equal(0);
      for (const name of ['close', 'next', 'zoom']) {
        const box = part(name).getBoundingClientRect();
        expect(box.top >= 0 && box.bottom <= innerHeight && box.width > 0, `${ON}, ${look}: ${name} in the window, ${box.top} to ${box.bottom} of ${innerHeight}`).to.equal(true);
        expect(document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2) === part(name), `${ON}, ${look}: a press meets ${name}`).to.equal(true);
      }
      const words = document.createRange();
      words.selectNodeContents(slides()[0].querySelector('[data-vera-part="caption"]'));
      expect(words.getBoundingClientRect().bottom <= part('close').getBoundingClientRect().top, `${ON}, ${look}: the caption's words above the buttons`).to.equal(true);
      viewer().close();
    }
  });

  it('a picture that did not load says so, with its link and a retry (CONTROL: a picture that loads says nothing)', async () => {
    await place([svg(1), BROKEN]);
    await open(1);
    await until(() => slides()[1].querySelector('[data-vera-part="failed"]') !== null, 'the failed note', 4000);
    expect(slides()[1].querySelector('[data-vera-part="failed"] a').href).to.equal(BROKEN);
    expect(slides()[0].querySelector('[data-vera-part="failed"]'), 'CONTROL').to.equal(null);
  });
});
