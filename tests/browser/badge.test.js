/**
 * **@vera-components/badge in the engines**: a marked span gets the look and an unmarked one none; each tone is its shared
 * token, as text when soft, as fill when solid, as edge when outline; the author's hue replaces the tone; the size follows
 * the text around it; digits are tabular; and `data-vera-look="none"`, on it or around it, drops the look. Colors are read
 * against a probe that resolves the same token, so no engine's color syntax is written here.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/badge/dist/development/vera-badge.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const place = async (markup) => {
  box.innerHTML = markup;
  await frame();
  return [...box.querySelectorAll('span')];
};
const style = (node) => getComputedStyle(node);
/** What `color: <value>` computes to here: the same token through the same engine. */
const resolved = (value) => {
  const probe = box.appendChild(document.createElement('i'));
  probe.style.color = value;
  const out = style(probe).color;
  probe.remove();
  return out;
};
const TONES = {
  accent: 'var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280)))',
  success: 'var(--vera-success,light-dark(#1a7f37,#4ac26b))',
  warning: 'var(--vera-warning,light-dark(#8a5a00,#e3b341))',
  danger: 'var(--vera-danger,light-dark(#c4321c,#ff7a66))',
  neutral: 'var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa))',
};

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'font:16px/1.5 sans-serif;color-scheme:light';
});
afterEach(() => box.remove());

describe('badge', () => {
  it('a marked span gets the look (CONTROL: an unmarked one has none)', async () => {
    const [badge, plain] = await place('<span data-vera-badge>12</span><span>12</span>');
    expect(style(plain).paddingLeft, `${ON}: CONTROL`).to.equal('0px');
    expect(style(badge).fontSize).to.equal('12px');
    expect(style(badge).fontWeight).to.equal('500');
    expect(style(badge).fontVariantNumeric).to.equal('tabular-nums');
    expect(Math.round(badge.getBoundingClientRect().height), ON).to.equal(20);
  });

  it('each tone is its shared token: the text when soft, the fill when solid, the edge when outline', async () => {
    for (const [name, token] of Object.entries(TONES)) {
      const value = name === 'neutral' ? '' : name;
      const [soft, solid, outline] = await place(
        `<span data-vera-badge="${value}">a</span><span data-vera-badge="${value}" data-vera-badge-variant="solid">b</span><span data-vera-badge="${value}" data-vera-badge-variant="outline">c</span>`,
      );
      const want = resolved(token);
      expect(style(soft).color, `${ON}: ${name} soft text`).to.equal(want);
      expect(style(soft).backgroundColor, `${name} soft fill is a tint, not none`).to.not.equal('rgba(0, 0, 0, 0)');
      expect(style(solid).backgroundColor, `${name} solid fill`).to.equal(want);
      expect(style(solid).color, `${name} solid text`).to.equal(resolved('var(--vera-accent-fg,light-dark(#fff,#0c0c10))'));
      expect(style(outline).borderTopColor, `${name} outline edge`).to.equal(want);
      expect(style(outline).backgroundColor, `${name} outline fill`).to.equal('rgba(0, 0, 0, 0)');
    }
  });

  it('a solid badge and a soft one read at 4.5:1 or more on every tone in both schemes (CONTROL: a text color equal to the fill reads 1:1)', async () => {
    /** Any computed color as sRGB bytes: the engine paints it, so no color syntax is parsed here. */
    const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    /** The page's own color first: a soft one's fill is a tint over it. */
    let page = '#fff';
    const rgb = (color) => {
      for (const each of [page, color]) {
        paint.fillStyle = each;
        paint.fillRect(0, 0, 1, 1);
      }
      return [...paint.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const lum = (bytes) => {
      const [r, g, b] = bytes.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (node) => {
      const [a, b] = [lum(rgb(style(node).color)), lum(rgb(style(node).backgroundColor))].sort((p, q) => q - p);
      return (a + 0.05) / (b + 0.05);
    };
    const [control] = await place('<span data-vera-badge="danger" data-vera-badge-variant="solid" style="--vera-accent-fg:var(--vera-danger,light-dark(#c4321c,#ff7a66))">a</span>');
    expect(ratio(control), `${ON}: CONTROL`).to.be.below(1.1);
    const read = [];
    for (const scheme of ['light', 'dark']) {
      box.style.colorScheme = scheme;
      page = scheme === 'light' ? '#fff' : '#17171c';
      for (const name of ['accent', 'success', 'warning', 'danger', '']) {
        const [solid, soft] = await place(`<span data-vera-badge="${name}" data-vera-badge-variant="solid">a</span><span data-vera-badge="${name}">b</span>`);
        expect(ratio(solid), `${scheme} ${name || 'neutral'}`).to.be.at.least(4.5);
        read.push([`${scheme} ${name || 'neutral'}`, Number(ratio(soft).toFixed(2))]);
      }
    }
    expect(read.filter(([, is]) => is < 4.5), `${ON}: soft`).to.deep.equal([]);
    expect(read.length, `${ON}: CONTROL, read`).to.equal(10);
  });

  it("the author's hue replaces the tone, and a page's theme token sets it", async () => {
    const [own, themed] = await place('<span data-vera-badge="success" style="--vera-badge-color:rgb(1, 2, 3)">a</span><span data-vera-badge="danger" style="--vera-danger:rgb(4, 5, 6)">b</span>');
    expect(style(own).color, ON).to.equal('rgb(1, 2, 3)');
    expect(style(themed).color).to.equal('rgb(4, 5, 6)');
  });

  it('its size follows the text around it', async () => {
    await place('<h2 style="font-size:24px">Title <span data-vera-badge>New</span></h2>');
    expect(style(box.querySelector('span')).fontSize, ON).to.equal('18px');
  });

  it('data-vera-look="none" on it or around it drops the look (CONTROL: the badge beside it keeps it)', async () => {
    const [kept, own, inside] = await place('<span data-vera-badge>a</span><span data-vera-badge data-vera-look="none">b</span><b data-vera-look="none"><span data-vera-badge>c</span></b>');
    expect(style(kept).paddingLeft, `${ON}: CONTROL`).to.not.equal('0px');
    expect(style(own).paddingLeft).to.equal('0px');
    expect(style(inside).paddingLeft).to.equal('0px');
  });
});
