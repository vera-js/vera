/**
 * **<vera-avatar> in the three engines: what jsdom cannot answer.** A picture that really loads, really fails, and had
 * failed before the script ran; an SVG with no size; a mended `src`; the author's picture with scripts blocked; the
 * square crop, sizes and shapes; the initials' contrast in light and dark, over every hue; a click through the
 * fallback; the status shapes; look none; the forced-colors rules as the engine parsed them (this runner emulates no
 * forced colors); hydration over server markup; and axe. Who speaks is read from the DOM (no row here can read an
 * engine's accessibility tree). Correctness only, headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { hydration } from '../../packages/renderer/dist/development/vera-renderer-hydration.js';
import '../../packages/components/avatar/dist/development/vera-avatar.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, hydration]);

const said = [];
const warn = console.warn;
console.warn = (...args) => {
  said.push(String(args[0]));
  warn(...args);
};

const svg = (size) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${size}><rect width="100%" height="100%" fill="#0a0"/></svg>`)}`;
const PICTURE = svg('width="120" height="60"');
const BROKEN = 'data:image/png;base64,broken';

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};
const style = (el) => getComputedStyle(el);
const box = (el) => el.getBoundingClientRect();
const fallbackOf = (wrap) => wrap.querySelector('[data-vera-part="fallback"]');
const stateIs = (img, state) => until(() => img.getAttribute('data-vera-avatar') === state, `the picture is ${state}`, 4000);
/** A CSS color as the engine paints it: one opaque pixel, read back. */
const painted = (color) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ink = canvas.getContext('2d');
  ink.fillStyle = color;
  ink.fillRect(0, 0, 1, 1);
  return [...ink.getImageData(0, 0, 1, 1).data];
};
const luminance = ([r, g, b]) => {
  const linear = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('vera-avatar: the picture', () => {
  it('one that loads shows, with no fallback; one that fails shows the initials; the alt is the one voice in both', async () => {
    const wrap = await mount(`<vera-avatar><img src="${PICTURE}" alt="Ada Lovelace"></vera-avatar><vera-avatar><img src="${BROKEN}" alt="Ada Lovelace"></vera-avatar>`);
    const [good, bad] = wrap.querySelectorAll('img');
    await stateIs(good, 'loaded');
    await stateIs(bad, 'failed');
    flush();
    const [shown, failed] = wrap.querySelectorAll('vera-avatar');
    expect(fallbackOf(shown), `${ON}: loaded`).to.equal(null);
    expect(style(good).opacity, `${ON}: loaded`).to.equal('1');
    expect(fallbackOf(failed).textContent, `${ON}: failed`).to.equal('AL');
    expect(fallbackOf(failed).getAttribute('aria-hidden'), `${ON}: the fallback is silent`).to.equal('true');
    expect(style(bad).opacity, `${ON}: the broken picture is not painted`).to.equal('0');
    expect([style(bad).display, style(bad).visibility, bad.getAttribute('aria-hidden')], `${ON}: and stays where a reader finds its alt`).to.deep.equal(['block', 'visible', null]);
    wrap.remove();
  });

  it('one that had failed before the element was served is read as failed, and one that had loaded as loaded', async () => {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<img src="${BROKEN}" alt="Ada Lovelace"><img src="${PICTURE}" alt="Ada Lovelace">`;
    const [bad, good] = wrap.querySelectorAll('img');
    document.body.append(wrap);
    await until(() => bad.complete && good.complete, 'both pictures settled', 4000);
    /** Their events are a task after `complete`. */
    await frames(2);
    let late = 0;
    for (const img of [bad, good]) for (const type of ['load', 'error']) img.addEventListener(type, () => (late += 1));
    for (const img of [bad, good]) {
      const avatar = document.createElement('vera-avatar');
      avatar.append(img);
      wrap.append(avatar);
    }
    flush();
    await Promise.resolve();
    flush();
    expect(late, `${ON}: CONTROL: no event came after, so the state was read`).to.equal(0);
    expect([bad, good].map((img) => img.getAttribute('data-vera-avatar')), ON).to.deep.equal(['failed', 'loaded']);
    expect(fallbackOf(bad.parentNode)?.textContent, ON).to.equal('AL');
    expect(fallbackOf(good.parentNode), ON).to.equal(null);
    wrap.remove();
  });

  it('an SVG with no size of its own is a loaded picture, heard or read', async () => {
    const wrap = await mount(`<vera-avatar><img src="${svg('viewBox="0 0 10 10"')}" alt="Ada"></vera-avatar><img src="${svg('')}" alt="Ada">`);
    const [heard, read] = wrap.querySelectorAll('img');
    await stateIs(heard, 'loaded');
    await until(() => read.complete, 'the bare one settled', 4000);
    await frames(2);
    const avatar = document.createElement('vera-avatar');
    avatar.append(read);
    wrap.append(avatar);
    flush();
    await Promise.resolve();
    expect(read.getAttribute('data-vera-avatar'), `${ON}: naturalWidth ${read.naturalWidth}`).to.equal('loaded');
    wrap.remove();
  });

  it('a failed picture, a lazy one included, is tried again when its src is mended, and the initials go', async () => {
    const wrap = await mount(`<vera-avatar><img loading="lazy" src="${BROKEN}" alt="Ada"></vera-avatar>`);
    const img = wrap.querySelector('img');
    await stateIs(img, 'failed');
    flush();
    expect(fallbackOf(wrap), `${ON}: CONTROL: the initials show`).to.not.equal(null);
    img.src = PICTURE;
    await stateIs(img, 'loaded');
    flush();
    expect(fallbackOf(wrap), ON).to.equal(null);
    wrap.remove();
  });

  it('with scripts blocked the author\'s <img> is there and shows; the control frame, with scripts, serves it', async () => {
    const framed = async (sandbox) => {
      const frame = document.createElement('iframe');
      if (sandbox !== null) frame.setAttribute('sandbox', sandbox);
      frame.srcdoc =
        `<vera-avatar><img src="${PICTURE}" alt="Ada Lovelace"></vera-avatar>` +
        "<script type=\"module\">import { wire } from '/packages/core/dist/development/vera.js';" +
        "import { renderer } from '/packages/renderer/dist/development/vera-renderer.js';" +
        "wire([renderer]); await import('/packages/components/avatar/dist/development/vera-avatar.js');</script>";
      const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
      document.body.append(frame);
      await loaded;
      return frame;
    };
    const control = await framed(null);
    await until(() => control.contentDocument.querySelector('img').hasAttribute('data-vera-avatar'), 'CONTROL: served with scripts', 4000);
    control.remove();
    const frame = await framed('allow-same-origin');
    const img = frame.contentDocument.querySelector('img');
    expect(img.hasAttribute('data-vera-avatar'), `${ON}: the script did not run`).to.equal(false);
    expect([box(img).width, img.naturalWidth, img.alt], `${ON}: the picture shows at its own size`).to.deep.equal([120, 120, 'Ada Lovelace']);
    frame.remove();
  });
});

describe('vera-avatar: the look', () => {
  it('2.5em and round by default; scale and shape; the size and radius tokens; a wide picture is cropped square, under height: auto too', async () => {
    const wrap = await mount(
      `<style>.reset img { max-width: 100%; height: auto }</style><div class="reset" style="font-size: 16px">` +
        `<vera-avatar name="A B"></vera-avatar><vera-avatar scale="sm" shape="square" name="A B"></vera-avatar>` +
        `<vera-avatar scale="lg" shape="rounded" name="A B"></vera-avatar>` +
        `<vera-avatar style="--vera-avatar-size: 100px; --vera-avatar-radius: 12px"><img src="${PICTURE}" alt="A B"></vera-avatar></div>`,
    );
    const avatars = [...wrap.querySelectorAll('vera-avatar')];
    const widths = avatars.map((avatar) => box(avatar).width);
    for (const [i, want] of [40, 32, 56, 100].entries()) {
      expect(widths[i], `${ON}: width ${i}`).to.be.closeTo(want, 0.5);
      expect(box(avatars[i]).height, `${ON}: height ${i}`).to.be.closeTo(want, 0.5);
    }
    const img = wrap.querySelector('img');
    await stateIs(img, 'loaded');
    expect(box(img).height, `${ON}: square under height: auto`).to.be.closeTo(100, 0.5);
    expect(style(img).objectFit, ON).to.equal('cover');
    expect([...avatars.slice(0, 3).map(fallbackOf), img].map((el) => style(el).borderTopLeftRadius), ON).to.deep.equal(['50%', '0px', '8px', '12px']);
    wrap.remove();
  });

  it('the initials fill the disc\'s middle and are readable, at least 4.5:1, on every hue and on none, in light and in dark', async () => {
    const wrap = await mount('<vera-avatar name="Ada Lovelace"></vera-avatar>');
    const node = fallbackOf(wrap);
    const worst = {};
    const backgrounds = {};
    for (const scheme of ['light', 'dark']) {
      wrap.style.colorScheme = scheme;
      const seen = new Set();
      worst[scheme] = Infinity;
      for (const hue of ['', ...Array(12).keys()]) {
        node.setAttribute('data-vera-avatar-fallback', hue);
        const [ink, paper] = [painted(style(node).color), painted(style(node).backgroundColor)];
        expect(paper[3], `${ON}: CONTROL: ${scheme} ${hue} is painted opaque`).to.equal(255);
        seen.add(paper.join());
        worst[scheme] = Math.min(worst[scheme], contrast(ink, paper));
      }
      backgrounds[scheme] = seen.size;
      expect(worst[scheme], `${ON}: ${scheme}, the worst hue`).to.be.at.least(4.5);
    }
    expect(backgrounds, `${ON}: CONTROL: twelve hues and none are thirteen colors`).to.deep.equal({ light: 13, dark: 13 });
    expect(contrast([255, 255, 255], [119, 119, 119]), 'CONTROL: the instrument reads #777 on white as 4.48').to.be.closeTo(4.48, 0.01);
    expect(style(node).textTransform, ON).to.equal('uppercase');
    wrap.remove();
  });

  it('a link around the picture stays a link where the initials are: a click on them follows it', async () => {
    const wrap = await mount(`<vera-avatar><a href="#ada"><img src="${BROKEN}" alt="Ada Lovelace"></a></vera-avatar>`);
    await stateIs(wrap.querySelector('img'), 'failed');
    flush();
    let clicked = 0;
    wrap.querySelector('a').addEventListener('click', (event) => {
      event.preventDefault();
      clicked += 1;
    });
    const r = box(fallbackOf(wrap));
    expect(r.width, `${ON}: CONTROL: the initials cover the picture`).to.be.closeTo(box(wrap.querySelector('img')).width, 0.5);
    await sendMouse({ type: 'click', position: [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] });
    expect(clicked, ON).to.equal(1);
    wrap.remove();
  });

  it('the status is a dot at the inline end, mirrored under rtl, its word in the tree and out of sight, and each kind its own shape', async () => {
    const kinds = ['online', 'away', 'busy', 'offline'];
    const dots = kinds.map((kind) => `<vera-avatar name="A B"><span data-vera-part="status" data-status="${kind}">${kind}</span></vera-avatar>`).join('');
    const wrap = await mount(`${dots}<div dir="rtl"><vera-avatar name="A B"><span data-vera-part="status">Online</span></vera-avatar></div>`);
    const all = [...wrap.querySelectorAll('[data-vera-part="status"]')];
    const rtl = all.pop();
    expect(box(all[0]).right, `${ON}: ltr`).to.be.closeTo(box(all[0].parentNode).right, 0.5);
    expect(box(rtl).left, `${ON}: rtl`).to.be.closeTo(box(rtl.parentNode).left, 0.5);
    for (const dot of [...all, rtl]) {
      expect([box(dot).width, box(dot).height].map(Math.round), `${ON}: the dot`).to.deep.equal([11, 11]);
      const range = document.createRange();
      range.selectNodeContents(dot);
      const text = range.getBoundingClientRect();
      expect(text.width, `${ON}: CONTROL: the word is laid out`).to.be.above(0);
      expect(text.left >= box(dot).right || text.right <= box(dot).left, `${ON}: the word is outside the dot, which clips it`).to.equal(true);
      expect(style(dot).overflowX, ON).to.equal('hidden');
    }
    /** The shape without its colors: which layers are drawn, and the border. */
    const shapes = all.map((dot) => `${style(dot).backgroundImage.replace(/\(.*$/s, '')} ${style(dot).borderTopWidth}`);
    expect(new Set(shapes).size, `${ON}: ${shapes.join(' | ')}`).to.equal(4);
    wrap.remove();
  });

  /**
   * The dot is drawn over the fallback and the picture. Both the dot and the fallback are positioned and the element writes
   * the fallback after the author's dot, so without its own stacking the fallback painted over the dot. The fallback takes
   * no pointer, so the row lends it one (an inline style of the test's own) to ask the engine which is on top. It asks a
   * quarter of the way into the dot toward the avatar's middle, not at the dot's center: hit testing follows the fallback's
   * round clip, and the dot's center sits just outside that circle (0.36 of the side from the middle on both axes, past
   * the radius of 0.5), so a probe there found the dot whatever was painted over it. The control hides the dot and finds
   * the fallback or the picture at the same point.
   */
  it('the status is drawn over the fallback and over a picture', async () => {
    const wrap = await mount(
      '<vera-avatar name="A B"><span data-vera-part="status">Online</span></vera-avatar>' +
        `<vera-avatar><img alt="A B" src="${PICTURE}"><span data-vera-part="status">Online</span></vera-avatar>`,
    );
    const [initials, pictured] = wrap.querySelectorAll('vera-avatar');
    await until(() => fallbackOf(initials) !== null, `${ON}: the fallback`, 2000);
    await stateIs(pictured.querySelector('img'), 'loaded');
    fallbackOf(initials).style.pointerEvents = 'auto';
    for (const host of [initials, pictured]) {
      const dot = host.querySelector('[data-vera-part="status"]');
      const { left, top, width, height } = box(dot);
      /** Toward the avatar's middle in both axes, whichever corner the dot sits in. */
      const whole = box(host);
      const x = left + width * (left + width / 2 > whole.left + whole.width / 2 ? 0.25 : 0.75);
      const y = top + height * (top + height / 2 > whole.top + whole.height / 2 ? 0.25 : 0.75);
      const name = (el) => `${el?.localName}${el?.getAttribute('data-vera-part') ? `[${el.getAttribute('data-vera-part')}]` : ''}`;
      dot.style.visibility = 'hidden';
      const beneath = host.ownerDocument.elementFromPoint(x, y);
      dot.style.visibility = '';
      expect(beneath !== null && beneath !== host && host.contains(beneath), `${ON}: CONTROL: with the dot hidden, the point is on the fallback or picture: ${name(beneath)}`).to.equal(true);
      const under = host.ownerDocument.elementFromPoint(x, y);
      expect(under === dot, `${ON}: on top inside the dot: ${name(under)}`).to.equal(true);
    }
    wrap.remove();
  });

  it('look none drops it all: the picture at its own size, the fallback plain text; on the status alone, only the dot', async () => {
    const wrap = await mount(
      `<vera-avatar data-vera-look="none"><img src="${PICTURE}" alt="Ada"></vera-avatar><vera-avatar data-vera-look="none" name="A B"></vera-avatar>` +
        '<vera-avatar name="A B"><span data-vera-part="status" data-vera-look="none">On</span></vera-avatar>',
    );
    const [plain, initials, dotless] = wrap.querySelectorAll('vera-avatar');
    await stateIs(plain.querySelector('img'), 'loaded');
    expect(box(plain.querySelector('img')).width, ON).to.equal(120);
    expect([style(plain).display, style(fallbackOf(initials)).position, style(dotless.querySelector('[data-vera-part="status"]')).position], ON).to.deep.equal(['inline', 'static', 'static']);
    expect(style(dotless).display, `${ON}: CONTROL: the look is on where it was not dropped`).to.equal('inline-block');
    wrap.remove();
  });

  it('a page rule of any strength wins, and [hidden] hides', async () => {
    const wrap = await mount('<style>.mine { display: grid }</style><vera-avatar class="mine" name="A B"></vera-avatar><vera-avatar hidden name="A B"></vera-avatar>');
    const [mine, hidden] = wrap.querySelectorAll('vera-avatar');
    expect([style(mine).display, style(hidden).display], ON).to.deep.equal(['grid', 'none']);
    expect(box(mine).height, `${ON}: CONTROL: the rest of the look applies`).to.be.above(0);
    wrap.remove();
  });

  it('forced colors: the initials get an edge and the dot system colors, as the engine parsed the rules', async () => {
    const wrap = await mount('<vera-avatar name="A B"></vera-avatar>');
    const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]);
    const forced = rules.filter((rule) => rule.conditionText?.includes('forced-colors') && [...rule.cssRules].some((inner) => inner.selectorText.includes('data-vera-avatar')));
    expect(forced.length, `${ON}: the block was kept`).to.equal(1);
    const [edge, dot] = [...forced[0].cssRules].map((rule) => rule.style);
    expect(edge.getPropertyValue('border-top-color').toLowerCase(), ON).to.equal('canvastext');
    expect([dot.getPropertyValue('--_vera-avatar-dot').trim(), dot.getPropertyValue('--_vera-avatar-hole').trim()], ON).to.deep.equal(['CanvasText', 'Canvas']);
    wrap.remove();
  });
});

describe('vera-avatar: in a page', () => {
  it("the server's markup is kept: the same fallback node, nothing said", async () => {
    const source = document.createElement('div');
    source.innerHTML = '<vera-avatar name="Ada Lovelace"></vera-avatar>';
    document.body.append(source);
    flush();
    const markup = source.innerHTML;
    expect(markup, `${ON}: CONTROL: the markup holds the initials`).to.include('AL');
    source.remove();
    said.length = 0;
    const wrap = document.createElement('div');
    wrap.innerHTML = markup;
    const before = fallbackOf(wrap);
    document.body.append(wrap);
    flush();
    await Promise.resolve();
    flush();
    expect(wrap.querySelectorAll('[data-vera-part="fallback"]').length, `${ON}: one fallback`).to.equal(1);
    expect(fallbackOf(wrap) === before, `${ON}: the same node`).to.equal(true);
    expect(said, ON).to.deep.equal([]);
    wrap.remove();
  });

  it("with hydration wired, the author's nodes beside the fallback are kept, over the server's markup too, and through a removal and a return", async () => {
    for (const inner of ['<span data-vera-part="status">Online</span>', '<img alt="Ada">'])
      for (const served of ['', '<span data-vera-part="fallback" aria-hidden="true">AL</span>']) {
        said.length = 0;
        const wrap = document.createElement('div');
        wrap.innerHTML = `<vera-avatar name="Ada Lovelace">${inner}${served}</vera-avatar>`;
        const host = wrap.firstElementChild;
        const theirs = host.firstElementChild;
        document.body.append(wrap);
        const settle = async () => {
          flush();
          await Promise.resolve();
          flush();
        };
        await settle();
        const read = () => [theirs.parentNode === host, host.querySelectorAll('[data-vera-part="fallback"]').length, fallbackOf(wrap)?.textContent];
        expect(read(), `${ON}: ${inner} ${served}`).to.deep.equal([true, 1, 'AL']);
        host.remove();
        await settle();
        wrap.append(host);
        await settle();
        expect(read(), `${ON}: back, ${inner} ${served}`).to.deep.equal([true, 1, 'AL']);
        expect(said, ON).to.deep.equal([]);
        wrap.remove();
      }
  });

  it('axe finds nothing over every state', async () => {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/node_modules/axe-core/axe.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    const wrap = await mount(
      `<vera-avatar><img src="${PICTURE}" alt="Ada"></vera-avatar><vera-avatar><img src="${BROKEN}" alt="Ada"></vera-avatar>` +
        '<vera-avatar name="Ada Lovelace"><span data-vera-part="status" data-status="busy">Busy</span></vera-avatar><vera-avatar aria-hidden="true"></vera-avatar>',
    );
    await stateIs(wrap.querySelectorAll('img')[1], 'failed');
    flush();
    const names = async () => (await window.axe.run(wrap)).violations.map((v) => `${v.id}: ${v.nodes.length}`);
    expect(await names(), ON).to.deep.equal([]);
    wrap.querySelector('img').removeAttribute('alt');
    expect(await names(), `${ON}: CONTROL: axe sees a picture with no alt`).to.include('image-alt: 1');
    wrap.remove();
  });
});
