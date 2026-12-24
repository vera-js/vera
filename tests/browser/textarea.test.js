/**
 * **@vera-components/textarea in the engines**: the sheet is adopted once into the document on import (twice imported,
 * still once), into a shadow root only by `adopt(root)`, and styles only the marked textarea; under
 * `data-vera-autosize` the textarea grows with its text, and its `rows` floor is the same height a native textarea
 * with those rows has (the positive control is the native one, which `field-sizing` would otherwise ignore). Every
 * floor row first asserts the engine has `field-sizing`, so an engine without it reads as a finding, never a pass.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { adopt } from '../../packages/components/textarea/dist/development/vera-textarea.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

const KEY = '_$veraTextareaLook$';
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const height = (element) => element.getBoundingClientRect().height;
const LINES = 'one\ntwo\nthree\nfour\nfive\nsix';

/** A fixed-width box, so text wraps the same in every row; removed after each. */
let box;
const place = async (markup, root = box) => {
  root.innerHTML = markup;
  await frame();
  return [...root.querySelectorAll('textarea')];
};

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:20em;font:16px/1.25 serif';
});
afterEach(() => box.remove());

describe('textarea: the sheet', () => {
  it('is adopted once into the document, and a second copy of the package adds no second sheet', async () => {
    const ours = () => document.adoptedStyleSheets.filter((sheet) => sheet === document[KEY]);
    expect(document[KEY], 'CONTROL: the import adopted a sheet under its key').to.be.an.instanceof(CSSStyleSheet);
    expect(ours().length).to.equal(1);
    await import('../../packages/components/textarea/dist/development/vera-textarea.js?copy=b');
    expect(ours().length, 'two copies, one sheet').to.equal(1);
  });

  it('styles the marked textarea and leaves an unmarked one and a look="none" one to the page', async () => {
    const [marked, plain, none] = await place('<textarea data-vera-textarea></textarea><textarea></textarea><textarea data-vera-textarea data-vera-look="none"></textarea>');
    const style = (element) => getComputedStyle(element);
    expect(style(plain).fontFamily, 'CONTROL: an unmarked textarea keeps the UA font, not the page one').to.not.equal(style(box).fontFamily);
    expect(style(marked).fontFamily, 'the marked one inherits the page font').to.equal(style(box).fontFamily);
    expect(style(marked).resize).to.equal('vertical');
    expect(style(none).fontFamily, 'look="none" drops it').to.equal(style(plain).fontFamily);
    expect(style(none).resize).to.equal(style(plain).resize);
  });

  it('a linked sheet file beside the adopted sheet changes nothing: the same rules twice', async () => {
    const [plain, grown] = await place('<textarea data-vera-textarea="lg" rows="3"></textarea><textarea data-vera-textarea data-vera-autosize rows="4">a\nb\nc\nd\ne\nf</textarea>');
    const read = () => [plain, grown].map((element) => {
      const style = getComputedStyle(element);
      return [height(element), element.getBoundingClientRect().width, style.fontSize, style.borderTopColor, style.paddingTop, style.resize];
    });
    const before = read();
    const link = document.head.appendChild(document.createElement('link'));
    link.rel = 'stylesheet';
    link.href = new URL('../../packages/components/textarea/dist/vera-textarea.css', import.meta.url).href;
    await new Promise((resolve, reject) => ((link.onload = resolve), (link.onerror = reject)));
    try {
      await frame();
      expect([...document.styleSheets].some((sheet) => sheet.ownerNode === link && [...sheet.cssRules].flatMap((rule) => [...(rule.cssRules ?? [])]).length > 10), 'CONTROL: the file loaded with its rules').to.equal(true);
      expect(read()).to.deep.equal(before);
    } finally {
      link.remove();
    }
  });

  it('sizes sm below md below lg', async () => {
    const [sm, md, lg] = await place('<textarea data-vera-textarea="sm"></textarea><textarea data-vera-textarea></textarea><textarea data-vera-textarea="lg"></textarea>');
    const size = (element) => parseFloat(getComputedStyle(element).fontSize);
    expect(size(md)).to.equal(16);
    expect(size(sm)).to.be.below(size(md));
    expect(size(lg)).to.be.above(size(md));
  });

  it('turns resize off while disabled', async () => {
    const [disabled] = await place('<textarea data-vera-textarea disabled></textarea>');
    expect(getComputedStyle(disabled).resize).to.equal('none');
  });

  it('reaches a shadow root only through adopt(root), once however often it is called', async () => {
    const root = box.attachShadow({ mode: 'open' });
    root.innerHTML = '<div style="font:16px serif"><textarea data-vera-textarea></textarea></div>';
    await frame();
    const textarea = root.querySelector('textarea');
    expect(getComputedStyle(textarea).resize, 'CONTROL: unstyled before adopt').to.not.equal('vertical');
    adopt(root);
    adopt(root);
    await frame();
    expect(getComputedStyle(textarea).resize).to.equal('vertical');
    expect(root.adoptedStyleSheets.length, 'one sheet for two calls').to.equal(1);
  });
});

/**
 * **Input's family**, as the README promises: the shared tokens, the danger edge on `aria-invalid="true"` and on
 * `:user-invalid`, the focus ring and the disabled fade. Each token is set to a color no default has, so a rule that
 * stopped reading it cannot pass by chance. The border color transitions (150 ms), so a color is read once it has
 * arrived.
 */
describe("textarea: input's family", () => {
  const style = (element) => getComputedStyle(element);
  const TOKENS = '--vera-border-control: rgb(1, 2, 3); --vera-surface: rgb(4, 5, 6); --vera-fg: rgb(7, 8, 9); --vera-radius: 5px; --vera-danger: rgb(10, 11, 12); --vera-focus: rgb(13, 14, 15)';

  it('takes the shared tokens: border, surface, text and radius (CONTROL: an unmarked textarea takes none)', async () => {
    box.style.cssText += `;${TOKENS}`;
    const [marked, plain] = await place('<textarea data-vera-textarea></textarea><textarea></textarea>');
    expect(style(plain).borderTopColor, 'CONTROL: the unmarked one is the engine\'s').to.not.equal('rgb(1, 2, 3)');
    expect(style(marked).borderTopColor, `${ON}: --vera-border-control`).to.equal('rgb(1, 2, 3)');
    expect(style(marked).backgroundColor, `${ON}: --vera-surface`).to.equal('rgb(4, 5, 6)');
    expect(style(marked).color, `${ON}: --vera-fg`).to.equal('rgb(7, 8, 9)');
    expect(style(marked).borderTopLeftRadius, `${ON}: --vera-radius`).to.equal('5px');
  });

  it('the border is --vera-danger on aria-invalid="true" and once the user has left an invalid value (CONTROL: before, and valid, it is not)', async () => {
    box.style.cssText += `;${TOKENS}`;
    const [marked, emptied, valid] = await place('<textarea data-vera-textarea aria-invalid="true"></textarea><textarea data-vera-textarea required></textarea><textarea data-vera-textarea></textarea><button>after</button>');
    await until(() => style(marked).borderTopColor === 'rgb(10, 11, 12)', `${ON}: aria-invalid turns the border`, 2000);
    expect(style(valid).borderTopColor, 'CONTROL: a valid textarea is the border token').to.equal('rgb(1, 2, 3)');
    expect(style(emptied).borderTopColor, 'CONTROL: untouched, it is not yet invalid to the user').to.equal('rgb(1, 2, 3)');
    // Required and emptied by the user, not minlength: WebKit never matches :user-invalid for a too-short textarea
    // (input's is matched), measured on Windows Playwright WebKit 27; see docs/BROWSER-LEDGER.md.
    emptied.focus();
    await sendKeys({ type: 'x' });
    await sendKeys({ press: 'Backspace' });
    expect(emptied.validity.valueMissing, 'CONTROL: the user typed and then emptied a required textarea').to.equal(true);
    box.querySelector('button').focus();
    await until(() => style(emptied).borderTopColor === 'rgb(10, 11, 12)', `${ON}: an invalid value the user left (:user-invalid) turns the border`, 2000);
  });

  // A pin on the engines, not on our rule: the README tells WebKit users to set aria-invalid for a too-short textarea.
  // The day WebKit matches it, this row goes red and that sentence and the ledger entry are retired.
  it('engine pin: a too-short textarea the user left matches :user-invalid on Chromium and Firefox, not on WebKit on Windows, and either answer on WebKit elsewhere, not measured (CONTROL: an input left too short matches on all three)', async () => {
    const [area] = await place('<textarea minlength="3"></textarea><input minlength="3"><button>after</button>');
    const line = box.querySelector('input');
    for (const control of [area, line]) {
      control.focus();
      await sendKeys({ type: 'x' });
      box.querySelector('button').focus();
    }
    await until(() => line.matches(':user-invalid'), `CONTROL on ${ON}: the input left too short matches`, 2000);
    expect(area.validity.tooShort, 'CONTROL: the textarea is too short').to.equal(true);
    /** The OS from `navigator.platform`: Playwright's WebKit says "Macintosh" in its user agent on Windows too. */
    if (ENGINE?.name === 'WebKit') {
      if (navigator.platform === 'Win32')
        expect(area.matches(':user-invalid'), `${ON} on Windows (navigator.platform ${navigator.platform}) now matches a too-short textarea: retire the README sentence and the ledger entry`).to.equal(false);
    } else await until(() => area.matches(':user-invalid'), `${ON}: the textarea left too short matches`, 2000);
  });

  it('a focused textarea draws a 2px ring in --vera-focus, offset 2px (CONTROL: no ring before focus)', async () => {
    box.style.cssText += `;${TOKENS}`;
    const [textarea] = await place('<textarea data-vera-textarea></textarea>');
    expect(style(textarea).outlineStyle, 'CONTROL: no ring before focus').to.equal('none');
    textarea.focus();
    await until(() => style(textarea).outlineColor === 'rgb(13, 14, 15)', `${ON}: the ring is --vera-focus`, 2000);
    expect(style(textarea).outlineStyle, `${ON}: a solid ring`).to.equal('solid');
    expect(parseFloat(style(textarea).outlineWidth), `${ON}: 2px`).to.equal(2);
    expect(parseFloat(style(textarea).outlineOffset), `${ON}: offset 2px`).to.equal(2);
  });

  it('a disabled textarea fades to half, as a disabled input does (CONTROL: enabled, it does not)', async () => {
    const [enabled, disabled] = await place('<textarea data-vera-textarea></textarea><textarea data-vera-textarea disabled></textarea>');
    expect(style(enabled).opacity, 'CONTROL: enabled').to.equal('1');
    expect(style(disabled).opacity, `${ON}: disabled`).to.equal('0.5');
  });
});

describe('textarea: data-vera-autosize', () => {
  it('CONTROL: this engine has field-sizing (a Windows WebKit without it is a finding, not a pass)', () => {
    expect(CSS.supports('field-sizing', 'content')).to.equal(true);
  });

  for (const rows of [undefined, 1, 2, 5, 10])
    it(`an empty one is as tall as a native textarea with ${rows === undefined ? 'no rows (2)' : `rows="${rows}"`}`, async () => {
      expect(CSS.supports('field-sizing', 'content')).to.equal(true);
      const attribute = rows === undefined ? '' : ` rows="${rows}"`;
      const [grown, native] = await place(`<textarea data-vera-textarea data-vera-autosize${attribute}></textarea><textarea data-vera-textarea${attribute}></textarea>`);
      expect(getComputedStyle(grown).fieldSizing, 'CONTROL: the rule applies').to.equal('content');
      expect(Math.abs(height(grown) - height(native)), `${height(grown)} vs native ${height(native)}`).to.be.at.most(1);
    });

  it("holds its floor under a page's reset, in a layer before ours, making every box border-box", async () => {
    const page = document.head.appendChild(document.createElement('style'));
    page.textContent = '@layer reset, vera; @layer reset { *, ::before, ::after { box-sizing: border-box } }';
    try {
      const [grown, native] = await place('<textarea data-vera-textarea data-vera-autosize rows="5"></textarea><textarea data-vera-textarea rows="5"></textarea>');
      expect(Math.abs(height(grown) - height(native))).to.be.at.most(1);
    } finally {
      page.remove();
    }
  });

  it('an empty one is as wide as a native textarea with no cols, near enough, also with the look off and in a narrow box; words widen it (CONTROL: a width of the page wins)', async () => {
    /** Letters of one width: a native one in Firefox adds the font's widest letter less its average one, which no unit of CSS says (44 px in macOS's serif). */
    box.style.fontFamily = 'monospace';
    const width = (el) => el.getBoundingClientRect().width;
    for (const off of ['', ' data-vera-look="none"']) {
      const [grown, native, own] = await place(`<textarea data-vera-textarea data-vera-autosize${off}></textarea><textarea data-vera-textarea${off}></textarea><textarea data-vera-textarea data-vera-autosize${off} style="min-width:0;width:60px"></textarea>`);
      expect(Math.abs(width(grown) - width(native)) < 40, `${width(grown)} beside ${width(native)}${off}`).to.equal(true);
      const empty = width(grown);
      grown.value = 'words that go on for more than twenty letters';
      expect(width(grown) > empty, 'words widen it').to.equal(true);
      expect(width(own) < 100, 'CONTROL').to.equal(true);
    }
    box.style.width = '80px';
    const [narrow] = await place('<textarea data-vera-textarea data-vera-autosize></textarea>');
    expect(narrow.clientWidth <= 120, `${narrow.clientWidth}: no wider than its box and its own padding`).to.equal(true);
    box.style.width = '';
  });

  it('with width:100% it stays inside its box (CONTROL: content-box with no limit passes it)', async () => {
    const [grown] = await place('<textarea data-vera-textarea data-vera-autosize style="width:100%"></textarea>');
    const widths = () => [grown.getBoundingClientRect().width, box.getBoundingClientRect().width];
    expect(getComputedStyle(grown).boxSizing, 'CONTROL').to.equal('content-box');
    expect(widths()[0]).to.be.at.most(widths()[1] + 0.5);
    grown.style.maxInlineSize = 'none';
    expect(widths()[0], 'CONTROL').to.be.above(widths()[1] + 5);
  });

  it("a page's own class sets the floor (CONTROL: without it the floor is two lines)", async () => {
    const page = document.head.appendChild(document.createElement('style'));
    page.textContent = '.tall-floor { min-block-size: 200px }';
    try {
      const [plain, tall, rows] = await place('<textarea data-vera-textarea data-vera-autosize></textarea><textarea class="tall-floor" data-vera-textarea data-vera-autosize></textarea><textarea class="tall-floor" data-vera-textarea data-vera-autosize rows="3"></textarea>');
      expect(height(plain), 'CONTROL').to.be.below(150);
      for (const each of [tall, rows]) expect(height(each)).to.be.at.least(200);
    } finally {
      page.remove();
    }
  });

  it('grows with its text, where a native textarea with the same rows does not', async () => {
    const [grown, native] = await place('<textarea data-vera-textarea data-vera-autosize rows="2"></textarea><textarea data-vera-textarea rows="2"></textarea>');
    const empty = height(grown);
    grown.value = native.value = LINES;
    await frame();
    expect(height(native), 'CONTROL: a native textarea keeps its rows').to.be.closeTo(empty, 1);
    expect(height(grown)).to.be.above(empty * 2);
  });

  it('has no resize handle, since a drag would pin its height and end the growth', async () => {
    const [grown, plain] = await place('<textarea data-vera-textarea data-vera-autosize></textarea><textarea data-vera-textarea></textarea>');
    expect(getComputedStyle(plain).resize, 'CONTROL: the look alone resizes').to.equal('vertical');
    expect(getComputedStyle(grown).resize).to.equal('none');
  });

  it('stops at an author cap and scrolls past it', async () => {
    const [grown] = await place('<textarea data-vera-textarea data-vera-autosize rows="2" style="max-block-size:3lh"></textarea>');
    grown.value = LINES;
    await frame();
    expect(grown.scrollHeight, 'the text is taller than the box').to.be.above(grown.clientHeight);
    expect(getComputedStyle(grown).overflowY, 'overflow is never touched').to.not.equal('hidden');
  });

  it('keeps growing under data-vera-look="none": the grow is behavior, not look', async () => {
    const [grown] = await place('<textarea data-vera-textarea data-vera-look="none" data-vera-autosize rows="2"></textarea>');
    const empty = height(grown);
    grown.value = LINES;
    await frame();
    expect(height(grown)).to.be.above(empty * 2);
  });
});
