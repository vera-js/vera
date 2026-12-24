/**
 * **Every version of every pattern, in the three engines, against today's components**: the page a person copies it into cannot be
 * mended from here. Each is loaded as `packages/patterns/index.html` shows it, on the minified bundles, and read for what the
 * files alone cannot say: that nothing is reported, that it stands with no script, twice on a page, at 320 px and with long
 * words, what axe finds in light and in dark, and which of a page's own rules win over it.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { ENGINE, ON } from './engine.js';
import { LONG_WORDS, ONCE } from './pattern-faults.js';
import { until } from './until.js';

const versions = await (await fetch('/pattern-versions')).json();
const HOME = '/packages/patterns/';
const WORD = 'Kostenvoranschlagserstellungsgebühr';
/**
 * The page's own, and one as wide as Linux's own: Verdana on Windows and macOS, and DejaVu Sans, drawn on the same widths. A machine may have
 * neither (Ubuntu's font settings are content with others), so `widen` spaces the letters out to that width where the font falls short.
 */
const FONTS = { "the page's font": null, 'a wide font': 'Verdana, "DejaVu Sans"' };
/** `WORD` in either, at 17px, is 322 px wide; 283 in the font Windows gives the page. */
const WIDE = 322;
const widthOf = (doc) => {
  const probe = doc.body.appendChild(doc.createElement('span'));
  probe.style.cssText = 'position:absolute;white-space:nowrap;font-size:17px';
  probe.textContent = WORD;
  const { width } = probe.getBoundingClientRect();
  probe.remove();
  return width;
};
const widen = (doc, font) => {
  const wanted = Math.max(widthOf(doc), WIDE);
  doc.body.style.fontFamily = font;
  const short = wanted - widthOf(doc);
  if (short > 0) doc.body.style.letterSpacing = `${short / WORD.length}px`;
  return wanted;
};

let frame;
afterEach(() => frame?.remove());

const framed = async (set, width = 1000) => {
  frame?.remove();
  frame = document.createElement('iframe');
  frame.style.cssText = `width:${width}px;height:800px;border:0`;
  let loaded = false;
  frame.onload = () => (loaded = true);
  set(frame);
  document.body.append(frame);
  /** With its address: an empty frame is "complete" too, at about:blank, before its page has come. */
  await until(() => loaded, () => `the frame's load event (${frame.contentDocument?.URL} is ${frame.contentDocument?.readyState})`, 10000);
  return { doc: frame.contentDocument, win: frame.contentWindow };
};
const open = async (id, { twice = false, width } = {}) => {
  const page = await framed((one) => (one.src = `${HOME}?${id}${twice ? '&twice' : ''}`), width);
  await until(() => page.doc.documentElement.hasAttribute('data-ready'), () => `${id} to be ready (${page.win.said?.join('; ')})`, 10000);
  await until(() => [...page.doc.querySelectorAll('main *')].every((node) => !node.localName.includes('-') || node.matches(':defined')), `${id}'s components to be defined`, 5000);
  await rested(page.doc);
  return page;
};
/**
 * Everything that moves as the page comes has begun, and is done; what never ends (a loop) is not waited for. An entrance begins some frames after the page is
 * ready: motion marks each element once its observer has answered, in the window or not, and turns those in it on by then or in a frame.
 * Only what is shown is waited for: Firefox holds a transition in a closed panel (`hidden="until-found"`) at 0 until the panel opens.
 */
const rested = async (doc) => {
  await until(() => [...doc.querySelectorAll('[data-vd-motion]')].every((node) => !node.checkVisibility() || node.hasAttribute('data-vm-armed')), 'the motion to be ready', 5000);
  for (let i = 0; i < 3; i++) await new Promise((resolve) => doc.defaultView.requestAnimationFrame(resolve));
  await until(() => doc.getAnimations().every((one) => !one.effect?.target?.checkVisibility() || one.playState !== 'running' || one.effect?.getComputedTiming().endTime === Infinity), 'the motion to end', 5000);
};
/**
 * Each thing that enters as it comes into view, brought there: until then it stands beside its place, and with taller text it is below the window
 * (Linux's own font, where this was found).
 */
const arrived = async ({ doc }) => {
  for (const node of doc.querySelectorAll('[data-vd-motion]'))
    if (shown(node)) {
      node.scrollIntoView();
      await until(() => node.hasAttribute('data-vm-on'), 'what enters to be on', 5000);
    }
  await rested(doc);
};
/** The pattern on a page with no script, with `more` CSS before its own. */
const still = async (id, more = '', mark = '') => {
  const html = await (await fetch(`${HOME}${id}/pattern.html`)).text();
  const page = await framed((one) => (one.srcdoc = `<!doctype html><html lang="en"><base href="${location.origin}${HOME}${id}/"><style>${more}</style><link rel="stylesheet" href="pattern.css"><body>${html}`));
  if (mark !== '') page.doc.querySelector('[class^="vp-"]').classList.add(mark);
  return page;
};
const axeIn = async ({ doc, win }) => {
  if (win.axe === undefined) {
    const script = doc.createElement('script');
    script.src = '/node_modules/axe-core/axe.min.js';
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = reject;
      doc.head.append(script);
    });
  }
  const { violations } = await win.axe.run(doc, { resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
  return violations.map((one) => `${one.id}: ${one.nodes.map((node) => node.target.join(' ')).join(', ')}`);
};
const shown = (node) => node.checkVisibility();

it('has patterns to run', () => expect(versions.length, ON).to.be.above(0));

for (const id of versions)
  describe(id, function () {
    /** Above the sum of a row's waits, so the wait that runs out names itself before mocha ends the row. */
    this.timeout(40000);

    it('reports nothing, and axe finds nothing in light or in dark', async () => {
      const page = await open(id);
      expect(page.win.said, ON).to.deep.equal([]);
      for (const scheme of ['light', 'dark']) {
        page.doc.documentElement.style.colorScheme = scheme;
        expect(await axeIn(page), `${ON}, ${scheme}`).to.deep.equal([]);
      }
      const low = page.doc.createElement('p');
      low.style.cssText = 'color:#777;background:#888';
      low.textContent = 'too close to its ground';
      page.doc.querySelector('main').append(low);
      expect((await axeIn(page)).join(), `${ON}: CONTROL`).to.contain('color-contrast');
    });

    it('stands twice on a page, each with names of its own', async function () {
      if (Object.hasOwn(ONCE, id)) return this.skip();
      const { doc, win } = await open(id, { twice: true });
      const [one, two] = doc.querySelectorAll('main > *');
      expect(two?.className, `${ON}: CONTROL, it is there twice`).to.equal(one.className);
      const ids = [...doc.querySelectorAll('main [id]')].map((node) => node.id);
      expect(new Set(ids).size, ON).to.equal(ids.length);
      for (const part of [one, two])
        for (const attribute of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for'])
          for (const node of part.querySelectorAll(`[${attribute}]`))
            for (const name of node.getAttribute(attribute).split(/\s+/)) expect(part.contains(doc.getElementById(name)), `${ON}: ${attribute}="${name}" points out of its own copy`).to.equal(true);
      expect(win.said, ON).to.deep.equal([]);
      return undefined;
    });

    it('stands with no script: what is hidden is, the rest is there', async () => {
      const { doc } = await still(id);
      const root = doc.querySelector('[class^="vp-"]');
      expect(root.getBoundingClientRect().height, ON).to.be.above(40);
      for (const node of root.querySelectorAll('[hidden]')) expect(shown(node), `${ON}: a hidden <${node.localName}>`).to.equal(false);
      /** In a closed popover, a button that is there opens it; and a button whose popover shows without it has nothing to open. */
      const popover = (node) => {
        const own = node.closest('[popover]');
        return (own !== null && !shown(own) && [...root.querySelectorAll('[popovertarget]')].some((one) => shown(one) && one.popoverTargetElement === own)) || (node.localName === 'button' && node.popoverTargetElement !== null && shown(node.popoverTargetElement));
      };
      for (const node of root.querySelectorAll('button, a, h1, h2')) expect(shown(node) || node.closest('[hidden]') !== null || popover(node), `${ON}: <${node.localName}> ${node.textContent}`).to.equal(true);
    });

    for (const [name, font] of Object.entries(FONTS))
      it(`stays inside 320 px, with long words too, in ${name}`, async () => {
        const page = await open(id, { width: 320 });
        const { doc, win } = page;
        if (font !== null) {
          const wanted = widen(doc, font);
          expect(widthOf(doc), `${ON}: CONTROL, a wide font`).to.be.at.least(wanted - 1);
        }
        /** A closed panel is not measured: what is in it still waits to enter. */
        const outside = () => [...doc.querySelectorAll('main *')].filter((node) => shown(node) && node.closest('[hidden]') === null && (node.getBoundingClientRect().right > 320.5 || node.getBoundingClientRect().left < -0.5 || (node.scrollWidth > node.clientWidth + 1 && node.clientWidth > 0))).map((node) => `<${node.localName}> ${node.textContent.trim().slice(0, 30)}`);
        expect(win.innerWidth, `${ON}: CONTROL`).to.equal(320);
        expect(doc.documentElement.scrollWidth, `${ON}: before anything has entered`).to.be.at.most(320);
        await arrived(page);
        expect(outside(), ON).to.deep.equal([]);
        expect(doc.documentElement.scrollWidth, ON).to.be.at.most(320);
        /** Each text of its own, so a label's too, beside the field it holds. */
        const texts = [...doc.querySelectorAll('main :is(button, a, figcaption, h1, h2, h3, h4, em, label, legend, small, summary)')].flatMap((node) => [...node.childNodes].filter((one) => one.nodeType === 3 && one.data.trim() !== ''));
        expect(texts.length, `${ON}: CONTROL, it has words`).to.be.above(0);
        for (const text of texts) text.data = WORD;
        await arrived(page);
        if (Object.hasOwn(LONG_WORDS, id)) {
          if (font !== null) expect(outside(), `${ON}: ${LONG_WORDS[id]}: it is not there, so take its line away`).to.not.deep.equal([]);
          return;
        }
        expect(outside(), `${ON}: long words`).to.deep.equal([]);
        expect(doc.documentElement.scrollWidth, `${ON}: long words`).to.be.at.most(320);
      });

    it('tells the chosen one apart in forced colors', async function () {
      /** Playwright's WebKit has no forced colors to turn on. */
      if (ENGINE?.name === 'WebKit') return this.skip();
      const { doc, win } = await open(id);
      const chosen = [...doc.querySelectorAll('main :is([aria-selected="true"], [aria-current]:not([aria-current="false"]), [aria-pressed="true"], [aria-checked="true"])')].filter(shown);
      const seen = (node) => ['backgroundColor', 'color', 'borderTopColor', 'borderTopWidth', 'outlineStyle', 'fontWeight', 'textDecorationLine'].map((name) => win.getComputedStyle(node)[name]).join();
      await emulateMedia({ forcedColors: 'active' });
      try {
        expect(win.matchMedia('(forced-colors: active)').matches, `${ON}: CONTROL`).to.equal(true);
        for (const node of chosen) {
          const other = [...node.parentElement.children].find((each) => each !== node && each.localName === node.localName);
          if (other !== undefined) expect(seen(node), `${ON}: <${node.localName}> ${node.textContent.trim()}`).not.to.equal(seen(other));
        }
      } finally {
        await emulateMedia({ forcedColors: 'none' });
      }
      return undefined;
    });

    it("loses to a page's own rule in no layer, and to a utility once the order is stated", async () => {
      const utility = '@layer utilities{.mine{color:rgb(1, 2, 3)}}';
      const color = async (css) => {
        const { doc, win } = await still(id, css, 'mine');
        return win.getComputedStyle(doc.querySelector('.mine')).color;
      };
      expect(await color('.mine{color:rgb(1, 2, 3)}'), `${ON}: in no layer`).to.equal('rgb(1, 2, 3)');
      expect(await color(`@layer theme, base, vera, components, utilities;${utility}`), `${ON}: the order stated`).to.equal('rgb(1, 2, 3)');
      expect(await color(utility), `${ON}: CONTROL, no order stated and ours comes last`).not.to.equal('rgb(1, 2, 3)');
    });
  });

/** Its links are written once, after the `<details>` that folds them, so no engine's own hiding of a closed one is in the way. */
if (versions.includes('header/1'))
  describe('header/1, folded and not', () => {
    const read = (doc) => ({ menu: shown(doc.querySelector('summary')), links: [...doc.querySelectorAll('li a')].filter(shown).length });
    const all = 5;

    it('where it is narrow the links are folded, and a press on the word shows them and hides them again', async () => {
      const { doc } = await open('header/1', { width: 400 });
      expect(read(doc), `${ON}: as it comes`).to.deep.equal({ menu: true, links: 0 });
      doc.querySelector('summary').click();
      await until(() => read(doc).links > 0, `${ON}: the links to show`, 2000);
      expect(read(doc), `${ON}: open`).to.deep.equal({ menu: true, links: all });
      const [word, first] = [doc.querySelector('summary'), doc.querySelector('li a')].map((node) => node.getBoundingClientRect());
      expect(first.top, `${ON}: under the word`).to.be.at.least(word.bottom);
      doc.querySelector('summary').click();
      await until(() => read(doc).links === 0, `${ON}: the links to fold`, 2000);
    });

    it('where there is room every link shows, closed or open, and nothing is there to press', async () => {
      const { doc } = await open('header/1', { width: 1000 });
      expect(read(doc), `${ON}: closed`).to.deep.equal({ menu: false, links: all });
      doc.querySelector('details').open = true;
      expect(read(doc), `${ON}: left open, then given room`).to.deep.equal({ menu: false, links: all });
    });

    it('a browser that knows no @container folds nothing and hides no link, in 320 px too', async () => {
      const css = await (await fetch(`${HOME}header/1/pattern.css`)).text();
      expect(css.split('@container (').length, `${ON}: CONTROL`).to.equal(2);
      const html = await (await fetch(`${HOME}header/1/pattern.html`)).text();
      const { doc } = await framed((one) => (one.srcdoc = `<!doctype html><html lang="en"><style>body{margin:0}${css.replace('@container (', '@unknown (')}</style><body>${html}`), 320);
      expect(read(doc), ON).to.deep.equal({ menu: false, links: all });
      expect(doc.documentElement.scrollWidth, ON).to.be.at.most(320);
    });
  });

/** Its lists are the browser's own popovers. The keys and presses are the engine's own, since a popover closes on nothing a page can say. */
if (versions.includes('header-menu/1'))
  describe('header-menu/1, its groups and its whole list', () => {
    const parts = (doc) => {
      const [menu, all] = [doc.querySelector('nav > button'), doc.querySelector('nav > [popover]')];
      return { menu, all, groups: [...all.querySelectorAll('li > button')], lists: [...all.querySelectorAll('li > [popover]')], links: [...all.querySelectorAll('a')] };
    };
    const isOpen = (list) => list.matches(':popover-open');
    /** A press where no control is, in the page's own coordinates. The frame is taller than the runner's window, and a press below that reaches nothing. */
    const pressAt = async (x, y) => {
      const { left, top } = frame.getBoundingClientRect();
      expect(top + y < innerHeight && left + x < innerWidth, `${ON}: CONTROL, the press is in the window`).to.equal(true);
      await sendMouse({ type: 'click', position: [Math.round(left + x), Math.round(top + y)] });
    };

    it('with room, a group opens under its own button and closes the one before; Escape and a press outside close it, and Escape leaves the focus on the button', async () => {
      const { doc } = await open('header-menu/1', { width: 1000 });
      const { menu, groups, lists, links } = parts(doc);
      expect([shown(menu), groups.map(shown), lists.map(shown)], `${ON}: as it comes`).to.deep.equal([false, [true, true], [false, false]]);
      for (const [i, button] of groups.entries()) {
        button.click();
        expect(lists.map(isOpen), `${ON}: ${button.textContent}`).to.deep.equal([i === 0, i === 1]);
        const [from, to] = [button, lists[i]].map((node) => node.getBoundingClientRect());
        if (CSS.supports('position-area: block-end')) expect([Math.abs(to.left - from.left) < 2, to.top >= from.bottom && to.top < from.bottom + 12], `${ON}: at its button, ${JSON.stringify([from, to])}`).to.deep.equal([true, true]);
        expect(shown(lists[i].querySelector('p')), `${ON}: the name is not said twice`).to.equal(false);
      }
      groups[1].focus();
      await sendKeys({ press: 'Escape' });
      await until(() => !lists.some(isOpen), `${ON}: Escape`, 2000);
      expect(doc.activeElement === groups[1], `${ON}: the focus`).to.equal(true);
      groups[0].click();
      expect(isOpen(lists[0]), `${ON}: CONTROL, open again`).to.equal(true);
      await pressAt(500, 450);
      await until(() => !lists.some(isOpen), `${ON}: a press outside`, 2000);
      groups[0].click();
      lists[0].querySelector('a').click();
      expect([isOpen(lists[0]), links.length], `${ON}: a press on a link leaves it open, as the CSS says`).to.deep.equal([true, 8]);
    });

    it('where it is narrow one button opens the whole list, every group open in it under its name, inside the window', async () => {
      const { doc } = await open('header-menu/1', { width: 320 });
      const { menu, all, groups, lists, links } = parts(doc);
      expect([shown(menu), links.filter(shown).length, shown(all)], `${ON}: as it comes`).to.deep.equal([true, 0, false]);
      menu.click();
      expect([links.filter(shown).length, groups.filter(shown).length, lists.map((list) => shown(list.querySelector('p')))], `${ON}: open`).to.deep.equal([links.length, 0, [true, true]]);
      const box = all.getBoundingClientRect();
      expect([box.left >= 0, box.right <= 320, box.bottom <= 800, box.top >= menu.getBoundingClientRect().bottom || !CSS.supports('position-area: block-end')], `${ON}: ${JSON.stringify(box)}`).to.deep.equal([true, true, true, true]);
      expect(all.scrollWidth, ON).to.be.at.most(all.clientWidth);
      menu.focus();
      await sendKeys({ press: 'Escape' });
      await until(() => links.filter(shown).length === 0, `${ON}: Escape`, 2000);
    });

    it('opened where it is narrow and then given room, as by a phone turned on its side, it stands across the window until it is closed', async () => {
      const { doc, win } = await open('header-menu/1', { width: 320 });
      const { menu, all, links } = parts(doc);
      menu.click();
      expect(isOpen(all), `${ON}: CONTROL`).to.equal(true);
      frame.style.width = '1000px';
      await until(() => win.innerWidth === 1000 && !shown(menu), `${ON}: the room`, 2000);
      const box = all.getBoundingClientRect();
      expect([isOpen(all), links.every(shown), box.left, box.right <= 1000 && box.right > 900, box.top, box.bottom <= 800], `${ON}: ${JSON.stringify(box)}`).to.deep.equal([true, true, 0, true, 72, true]);
      doc.querySelector('nav > a').focus();
      await sendKeys({ press: 'Escape' });
      await until(() => !isOpen(all), `${ON}: Escape`, 2000);
      const [list, header] = [all, doc.querySelector('header')].map((node) => node.getBoundingClientRect());
      expect([shown(all), list.top >= header.top && list.bottom <= header.bottom], `${ON}: back in the header, ${JSON.stringify([list, header])}`).to.deep.equal([true, true]);
    });

    for (const width of [320, 1000])
      it(`open at ${width} px, axe finds nothing in light or in dark`, async () => {
        const page = await open('header-menu/1', { width });
        const { menu, groups } = parts(page.doc);
        (width === 320 ? menu : groups[0]).click();
        expect(page.doc.querySelectorAll(':popover-open').length, `${ON}: CONTROL`).to.equal(1);
        for (const scheme of ['light', 'dark']) {
          page.doc.documentElement.style.colorScheme = scheme;
          expect(await axeIn(page), `${ON}, ${scheme}`).to.deep.equal([]);
        }
      });
  });

/** What goes in its <div> is an editor's, not ours: all that Vera's own two write, and what a person puts in beside it. */
if (versions.includes('entry/1'))
  describe("entry/1, with all that an editor writes", () => {
    const LINE = 'const answer = everything.that.stands.on(one).very.long.line();';
    const row = (tag, words) => `<tr>${words.map((word) => `<${tag}>${word}</${tag}>`).join('')}</tr>`;
    const table = `<table><thead>${row('th', ['Material', 'Price', 'Delivery', 'Guarantee'])}</thead><tbody>${row('td', ['Weatherproof larch', '$1,240', 'Two weeks', 'Ten years'])}${row('td', [WORD, '$9', WORD, 'None'])}</tbody></table>`;
    const all = `<h2>Two</h2><h3>Three</h3><h4>Four</h4><p>Words with <code>${LINE}</code>, <strong>strong</strong>, <em>soft</em>, <s>gone</s>, <mark>marked</mark> and <kbd>Ctrl</kbd>.</p><hr>
      <ul><li>One<ul><li>Inside</li></ul></li><li><input type="checkbox" checked disabled aria-label="Done"> A task</li></ul><ol><li>First</li></ol><blockquote><p>Said</p></blockquote><pre><code>${LINE}</code></pre>
      <figure><img src="images/garden.svg" width="720" height="480" alt="A garden"><figcaption>A caption</figcaption></figure><video width="1280" height="720" controls></video>${table}`;

    it('at 320 px the page does not go sideways, and a table is still a table; only code is moved, and a table in a box of its own', async () => {
      const { doc, win } = await open('entry/1', { width: 320 });
      const body = doc.querySelector('.vp-entry > div');
      body.innerHTML = `${all}<div tabindex="0" role="region" aria-label="Prices">${table}</div>`;
      await until(() => body.querySelector('img').complete, `${ON}: the picture`, 5000);
      const [plain, boxed] = body.querySelectorAll('table');
      const wide = [...body.querySelectorAll('*')].filter((node) => node.closest('pre, [role="region"]') === null && node.getBoundingClientRect().right > 320.5).map((node) => node.localName);
      expect([wide, doc.documentElement.scrollWidth <= 320], ON).to.deep.equal([[], true]);
      expect([plain, plain.rows[1], plain.rows[1].cells[0]].map((node) => win.getComputedStyle(node).display), `${ON}: a table`).to.deep.equal(['table', 'table-row', 'table-cell']);
      for (const [name, node] of [['code', body.querySelector('pre')], ['the boxed table', boxed.parentElement]]) expect(node.scrollWidth > node.clientWidth, `${ON}: ${name} is moved`).to.equal(true);
    });

    it('axe finds nothing in it, in light or in dark', async () => {
      const page = await open('entry/1', { width: 1000 });
      page.doc.querySelector('.vp-entry > div').innerHTML = all.replace(/<video.*<\/video>/, '');
      for (const scheme of ['light', 'dark']) {
        page.doc.documentElement.style.colorScheme = scheme;
        expect(await axeIn(page), `${ON}, ${scheme}`).to.deep.equal([]);
      }
    });
  });

/** One entry goes in for each of a page's own, so nothing may lean on how many there are. */
if (versions.includes('entries/1'))
  describe('entries/1, as many cards as there are', () => {
    it('one card is as wide as one of three and stands where the first did, none leaves the heading alone, and a card is pressed anywhere', async () => {
      const { doc } = await open('entries/1', { width: 1000 });
      const cards = [...doc.querySelectorAll('li')];
      const box = (node) => {
        const { left, top, width } = node.getBoundingClientRect();
        return [left, top, width].map(Math.round);
      };
      const was = box(cards[0]);
      expect([cards.length, was[2] < 400], `${ON}: CONTROL`).to.deep.equal([3, true]);
      const { left, bottom } = cards[0].getBoundingClientRect();
      expect(doc.elementFromPoint(left + 8, bottom - 8), `${ON}: the link reaches over its card`).to.equal(cards[0].querySelector('a'));
      cards[1].remove();
      cards[2].remove();
      expect(box(cards[0]), `${ON}: one`).to.deep.equal(was);
      cards[0].remove();
      expect([doc.querySelector('ul').getBoundingClientRect().height, shown(doc.querySelector('h2'))], `${ON}: none`).to.deep.equal([0, true]);
    });
  });

/** A choice is the browser's own radio button, and the sections follow it in CSS alone. */
if (versions.includes('branches/1'))
  describe('branches/1, a region chosen', () => {
    const regions = (part) => [...part.querySelectorAll('h3')].filter(shown).map((node) => node.textContent);
    const all = ['North', 'Center', 'South'];

    it('shows that region alone, and all of them again, with no script on the page', async () => {
      const { doc } = await still('branches/1');
      const choices = [...doc.querySelectorAll('input')];
      expect(choices.length, `${ON}: CONTROL`).to.equal(all.length + 1);
      expect(regions(doc), `${ON}: as it comes`).to.deep.equal(all);
      for (const [i, name] of all.entries()) {
        choices[i + 1].click();
        expect(regions(doc), `${ON}: ${name}`).to.deep.equal([name]);
      }
      choices[0].click();
      expect(regions(doc), `${ON}: all`).to.deep.equal(all);
    });

    it('twice on a page, each has a choice of its own, and what Enter does sends nothing', async () => {
      const { doc, win } = await open('branches/1', { twice: true });
      const [one, two] = doc.querySelectorAll('main > *');
      one.querySelectorAll('input')[1].click();
      expect([regions(one), regions(two)], ON).to.deep.equal([['North'], all]);
      const address = win.location.href;
      let sent = 0;
      doc.addEventListener('submit', () => sent++);
      one.querySelector('form').requestSubmit();
      await new Promise((resolve) => win.requestAnimationFrame(() => win.setTimeout(resolve)));
      expect(sent, `${ON}: CONTROL, it was asked to`).to.equal(1);
      expect([win.location.href, regions(one)], ON).to.deep.equal([address, ['North']]);
    });
  });

/** The rows above read it closed: the viewer is made at the first press, and its look is the pattern's own. */
if (versions.includes('gallery/1'))
  describe('gallery/1, open', () => {
    const opened = async (width) => {
      const page = await open('gallery/1', { width });
      page.doc.querySelector('figure a').click();
      await until(() => page.doc.querySelector('dialog')?.open && page.doc.querySelector('[data-vera-part="slides"] img')?.complete, `${ON}: the viewer and its first picture`, 5000);
      return page;
    };
    const part = (doc, name) => doc.querySelector(`[data-vera-part="${name}"]`);

    /**
     * The one finding is the viewer's list: it scrolls sideways, and neither it nor anything in it is marked as taking the focus, which axe reads as out of a
     * keyboard's reach. The arrow keys turn the pictures from wherever the focus is in the viewer, and two of the buttons do too: the row after this one.
     */
    it('axe finds the list of pictures alone, on a light page and on a dark one, and the viewer is dark on both', async () => {
      const page = await opened(1000);
      for (const scheme of ['light', 'dark']) {
        page.doc.documentElement.style.colorScheme = scheme;
        expect(page.win.getComputedStyle(part(page.doc, 'viewer')).colorScheme, `${ON}, ${scheme}`).to.equal('dark');
        const found = await axeIn(page);
        expect(found.length, `${ON}, ${scheme}: ${found.join(' | ')}`).to.equal(1);
        expect(found[0], `${ON}, ${scheme}`).to.match(/^scrollable-region-focusable: [^,]*data-vera-lightbox-slides[^,]*$/);
      }
      expect(page.win.said, ON).to.deep.equal([]);
    });

    it('a keyboard reaches every picture: the arrow keys from what has the focus at the opening and from each button, and the buttons', async () => {
      const { doc, win } = await opened(1000);
      const count = () => part(doc, 'count').textContent;
      const all = doc.querySelectorAll('figure a').length;
      let told = 0;
      doc.addEventListener('lightboxchange', (event) => (told = event.detail.index));
      /**
       * At rest, by the viewer's own event: the count turns halfway, and a key pressed in the second half of a slide goes to the picture that is
       * coming already, so one step of two is lost. This row does not cover that.
       */
      const at = (n) => until(() => count() === `${n} of ${all}` && told === n - 1, () => `${ON}: picture ${n}, at "${count()}", told ${told + 1}`, 4000);
      expect(all, `${ON}: CONTROL`).to.be.above(2);
      /** Taken by the viewer, so the browser does not scroll the list by the same key. */
      const press = (key) => expect(doc.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })), `${ON}: ${key} is taken`).to.equal(false);
      /** A button, or the list itself: Chromium gives a scrolling box with nothing to focus in it the focus by itself. */
      expect(part(doc, 'viewer').contains(doc.activeElement), `${ON}: the focus is in the viewer, on <${doc.activeElement?.localName}>`).to.equal(true);
      await at(1);
      for (let n = 2; n <= all; n++) {
        press('ArrowRight');
        await at(n);
      }
      for (const name of ['close', 'zoom', 'previous']) {
        part(doc, name).focus();
        expect(doc.activeElement === part(doc, name), `${ON}: CONTROL, ${name} has the focus`).to.equal(true);
        press('ArrowLeft');
        await at(all - 1);
        press('ArrowRight');
        await at(all);
      }
      part(doc, 'previous').click();
      await at(all - 1);
      part(doc, 'next').click();
      await at(all);
    }).timeout(20000);

    for (const width of [320, 1000])
      it(`at ${width} px its buttons are inside the window and the words stand above them`, async () => {
        const { doc } = await opened(width);
        const buttons = [...part(doc, 'bar').children].filter(shown);
        expect(buttons.length, `${ON}: CONTROL, four buttons and the count`).to.equal(5);
        for (const node of buttons) {
          const box = node.getBoundingClientRect();
          expect(box.left >= 0 && box.right <= width && box.bottom <= 800, `${ON}: ${node.textContent}`).to.equal(true);
        }
        const caption = part(doc, 'caption');
        const words = doc.createRange();
        words.selectNodeContents(caption);
        expect(caption.textContent, `${ON}: CONTROL`).to.equal(doc.querySelector('figcaption').textContent);
        expect(words.getBoundingClientRect().bottom, ON).to.be.at.most(Math.min(...buttons.map((node) => node.getBoundingClientRect().top)));
      });

    it('fills the window with its picture, and closing gives the focus back to the link', async () => {
      const { doc } = await opened(1000);
      expect(part(doc, 'slides').querySelector('img').getBoundingClientRect().width, `${ON}: not the small one`).to.be.above(900);
      part(doc, 'close').click();
      await until(() => !doc.querySelector('dialog').open && doc.activeElement === doc.querySelector('figure a'), `${ON}: closed, the focus back`, 3000);
    });
  });
