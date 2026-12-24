/**
 * **The lean motion host in real engines** (`@verajs/motion/host` + `/intersection` on `@verajs/directives/core`): what
 * jsdom cannot show. A real `IntersectionObserver` plays an element that scrolls in and resets it when it leaves
 * through the bottom; a shadow root gets its own sheet and its element's resting state from it; reduced motion shows
 * the played state; and, in development, `enableMotion()` steps the neutralizer aside.
 *
 * The node suite (`tests/motion-host.test.mjs`) covers the host's decisions broadly; this file is the platform half.
 * The rows about the development-only force are skipped in the production pass, by name (`./production-skips.js`).
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendMouse, resetMouse } from '@web/test-runner-commands';
import { until, ever, frames } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost, enableMotion } from '../../packages/motion/dist/development/vera-motion-host.js';
import { intersection } from '../../packages/motion/dist/development/vera-motion-intersection.js';
import { stagger } from '../../packages/motion/dist/development/vera-motion-stagger.js';
import { renderHostMotion } from '../../packages/motion/dist/development/vera-motion-host-ssr.js';
import { OPEN, CLOSED, gatedBy } from '../fixtures/motion-when-texts.mjs';

const FADE = "{ keyframes: { opacity: '0, 1' }, play: 0.2 }";
const filterOf = (el) => getComputedStyle(el).filter;

let host;
before(() => { wireDirectives([motionHost, intersection, stagger]); });
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); window.scrollTo(0, 0); });
afterEach(async () => {
  host.remove();
  window.scrollTo(0, 0);
  await emulateMedia({ reducedMotion: 'no-preference' });
});

/** An element `below` viewports down the page (0: at the top, in view), with a viewport of room after it. */
const mount = (below = 0, root = host, value = FADE) => {
  const spacer = document.createElement('div');
  spacer.style.height = `${below * 100}vh`;
  const el = document.createElement('div');
  el.textContent = 'x';
  el.style.height = '40px';
  el.setAttribute('data-vd-motion', value);
  /** Room below, so the page can scroll the element above the trigger line (at the very end it cannot). */
  const after = document.createElement('div');
  after.style.height = '100vh';
  root.append(spacer, el, after);
  return el;
};

describe('the lean motion host in a real engine', () => {
  /**
   * **A written trigger line, at the edges** (2026-12-07): `scroll: 'N%'` beside `play` plays once the element's top is
   * above N% of the viewport, through one observer whose root is the viewport shortened to N% (rootMargin bottom
   * N - 100%). At 0% that root has no height, so an engine might never report the element; each line is checked 10px
   * short of it (no play) and 10px past it (plays), with 50% as the CONTROL.
   */
  for (const line of [50, 1, 0]) {
    it(`a written line of ${line}% plays the element once its top passes it, and not before`, async () => {
      const el = mount(2, host, `{ keyframes: { opacity: '0, 1' }, play: 0.2, scroll: '${line}%' }`);
      await until(() => el.hasAttribute('data-vm-armed'), 'the element to arm', 3000);
      const at = (y) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - y);
      at((innerHeight * line) / 100 + 10);
      expect(await ever(() => el.hasAttribute('data-vm-on'), 400), `${line}%: CONTROL, 10px short of the line it rests`).to.equal(false);
      at((innerHeight * line) / 100 - 10);
      await until(() => el.hasAttribute('data-vm-on'), `${line}%: the element to play 10px past its line`, 3000);
    });
  }

  it('an element in view plays to its end state', async () => {
    const el = mount(0);
    await until(() => el.hasAttribute('data-vm-on'), 'the element in view to play', 3000);
    await until(() => filterOf(el) === 'opacity(1)', 'the played state to land', 3000);
  });

  /** `play: -1` was written as `transition-duration: -1s`, which is no CSS: the element was at its end at once, with no motion. */
  it('a `play` out of range is replaced by the page default, so the element still moves', async () => {
    const plain = host.appendChild(document.createElement('p'));
    plain.style.transitionDuration = '-1s';
    expect(getComputedStyle(plain).transitionDuration, 'CONTROL: the engine drops a negative duration').to.equal('0s');
    motionHost({ play: 0.8 });
    try {
      for (const [written, seconds] of [['-1', '0.8s'], ['3601', '0.8s'], ['0', '0s'], ['3600', '3600s']]) {
        const el = mount(2, host, `{ keyframes: { opacity: '0, 1' }, play: ${written} }`);
        await until(() => el.hasAttribute('data-vm-armed'), 'the element to arm', 3000);
        el.scrollIntoView({ block: 'center' });
        await until(() => el.hasAttribute('data-vm-on'), `play: ${written}: the element to play`, 3000);
        expect(getComputedStyle(el).transitionDuration, `play: ${written}`).to.equal(seconds);
        if (seconds !== '0s') expect(el.getAnimations().length, `play: ${written}: it is moving`).to.be.above(0);
        host.textContent = '';
        window.scrollTo(0, 0);
      }
    } finally {
      motionHost({});
    }
  });

  /** `querySelector` closes these itself and takes them; inside a rule each swallows what follows, and `insertRule` throws. */
  it('a `when` left open is refused and named, on the page and by the server pass, and every element of it is left alone', async () => {
    const said = [];
    const { warn, error } = console;
    console.warn = console.error = (...args) => { said.push(args.map(String).join(' ')); };
    const refusals = () => said.splice(0).filter((line) => line.includes('motion-setting-selector')).length;
    try {
      mount(0, host, gatedBy(':has(.a)', 0.4));
      const first = mount(0);
      await until(() => first.hasAttribute('data-vm-motion'), 'CONTROL: the element after a refused one to start', 3000);
      /** One in development and none in production, which prints nothing: whichever this build is, an open one reads the same. */
      const each = refusals();
      for (const when of OPEN) {
        expect(document.createDocumentFragment().querySelector(when), `CONTROL: the engine takes ${when}`).to.equal(null);
        const pair = [0, 1].map(() => mount(0, host, gatedBy(when, 0.4)));
        const plain = mount(0);
        await until(() => plain.hasAttribute('data-vm-motion'), `CONTROL: ${when}: a plain element after them starts`, 3000);
        for (const element of pair) expect([element.hasAttribute('data-vm-motion'), filterOf(element)], when).to.deep.equal([false, 'none']);
        expect(refusals(), `${when}: named once an element`).to.equal(each * 2);

        const page = document.implementation.createHTMLDocument('');
        page.body.append(...pair.map((element) => page.importNode(element)), page.importNode(plain));
        for (const element of page.body.children) for (const { name } of [...element.attributes]) if (name.startsWith('data-vm-')) element.removeAttribute(name);
        const { rendered, problems } = renderHostMotion(page, { wire: [motionHost, intersection] });
        expect([rendered, problems.filter(({ code }) => code === 'motion-setting-selector').length], `${when}, served`).to.deep.equal([1, each * 2]);
        said.length = 0;
        host.replaceChildren();
      }
    } finally {
      console.warn = warn;
      console.error = error;
    }
  });

  /** `/* ` opens a comment 66,667 times and closes none, and an engine takes it: read through, each opening looks to the end. */
  it('a `when` of 200,000 characters is refused by its length, before anything reads through it', async () => {
    const plain = document.createElement('p'), long = document.createElement('p');
    plain.setAttribute('data-vd-motion', FADE);
    long.setAttribute('data-vd-motion', gatedBy('/* '.repeat(66_667), 0));
    const from = performance.now();
    host.append(long, plain);
    await until(() => plain.hasAttribute('data-vm-motion'), 'CONTROL: the element after it starts', 10000);
    const took = performance.now() - from;
    expect(long.hasAttribute('data-vm-motion')).to.equal(false);
    expect(took, 'milliseconds').to.be.below(500);
  });

  it('a `when` that closes what it opens is taken, with brackets, quotes and comments held as text', async () => {
    for (const when of CLOSED) {
      expect(document.createDocumentFragment().querySelector(when), `CONTROL: the engine takes ${when}`).to.equal(null);
      const el = mount(0, host, gatedBy(when, 0.4));
      await until(() => el.hasAttribute('data-vm-armed'), `${when} to start`, 3000);
      expect(el.matches(when), `CONTROL: ${when} matches nothing here`).to.equal(false);
      await until(() => filterOf(el) === 'opacity(0.4)', `${when}: at its start, its gate shut`, 3000);
      host.replaceChildren();
    }
  });

  it('an element below the fold rests until it scrolls in, and resets when it leaves through the bottom', async () => {
    const el = mount(2);
    await until(() => el.hasAttribute('data-vm-armed'), 'the element to arm', 3000);
    expect(filterOf(el), 'at rest below the fold').to.equal('opacity(0)');
    expect(await ever(() => el.hasAttribute('data-vm-on'), 300), 'CONTROL: it does not play while out of view').to.equal(false);
    el.scrollIntoView({ block: 'center' });
    await until(() => el.hasAttribute('data-vm-on'), 'the element to play once scrolled in', 3000);
    window.scrollTo(0, 0);
    await until(() => !el.hasAttribute('data-vm-on'), 'the element to reset once it leaves through the bottom', 3000);
  });

  it('a shadow root gets its own sheet, and the element its resting state from it', async () => {
    const shadow = host.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    const el = mount(2, shadow);
    await until(() => el.hasAttribute('data-vm-motion'), 'the element inside the shadow root to activate', 3000);
    expect(shadow.querySelector('style[data-vm-sheet]')?.sheet, 'the sheet is in the shadow root').to.not.equal(null);
    expect(filterOf(el), 'its resting state comes from that sheet').to.equal('opacity(0)');
  });

  it('reduced motion turned on while an element plays ends the play at once', async () => {
    /** Scrolled to once it is ready, so its play hangs on nothing but being seen. */
    const el = mount(2, host, "{ keyframes: { opacity: '0, 1' }, play: 3, ease: 'linear' }");
    await until(() => el.hasAttribute('data-vm-armed'), 'the element to arm', 3000);
    el.scrollIntoView();
    await until(() => el.getAnimations()[0]?.currentTime > 100, 'CONTROL: the play to be under way', 3000);
    expect(filterOf(el), 'CONTROL: it is not at its end').to.not.equal('opacity(1)');
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => filterOf(el) === 'opacity(1)', 'the end', 1000);
    expect(el.getAnimations().length, 'and nothing runs').to.equal(0);
  });

  it('reduced motion shows the played state; enableMotion() (development) lets the author see the animation', async () => {
    const el = mount(2);
    await until(() => el.hasAttribute('data-vm-armed'), 'the element to arm', 3000);
    expect(filterOf(el), 'CONTROL: at rest with no preference').to.equal('opacity(0)');
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => filterOf(el) === 'opacity(1)', 'reduced motion to show the played state, out of view', 3000);
    enableMotion();
    expect(document.documentElement.hasAttribute('data-vm-force'), 'the root is marked').to.equal(true);
    await until(() => filterOf(el) === 'opacity(0)', 'the forced page to rest again, so the play can be seen', 3000);
    document.documentElement.removeAttribute('data-vm-force');
  });

  /**
   * The write-path case: `enableMotion()` marks the roots that exist when it is called, and a root whose sheet is made
   * AFTER it is marked as its delivery is made (deliver.ts). Without that, a shadow root attached later would stay
   * neutralized under reduced motion while the page around it animated.
   */
  it('a shadow root created after enableMotion() is forced too', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    enableMotion();
    const holder = host.appendChild(document.createElement('div'));
    const shadow = holder.attachShadow({ mode: 'open' });
    const el = mount(2, shadow);
    await until(() => el.hasAttribute('data-vm-armed'), 'the late root\'s element to arm', 3000);
    expect(holder.hasAttribute('data-vm-force'), 'the late root\'s host is marked').to.equal(true);
    expect(filterOf(el), 'forced: it rests under reduced motion, so its play can be seen').to.equal('opacity(0)');
    /** CONTROL: unmarked, the same root is neutralized, so the reading above is the override and not the setup. */
    holder.removeAttribute('data-vm-force');
    await until(() => filterOf(el) === 'opacity(1)', 'unmarked, reduced motion shows the played state', 3000);
    document.documentElement.removeAttribute('data-vm-force');
  });

  /**
   * Every rule inside the reduced-motion block steps aside for a forced root, and the no-script block does NOT: with no
   * script the trigger never fires, so a forced root there would be left at rest with nothing to play it.
   */
  it('every reduced-motion rule carries the force exclusion, and the no-script rules do not', async () => {
    mount(0);
    const shadow = host.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    mount(0, shadow);
    await until(() => shadow.querySelector('style[data-vm-sheet]')?.sheet, 'the shadow root\'s sheet', 3000);
    /** Wherever the host put each root's sheet: a `<style>` it made, or a constructed sheet it adopted. */
    const blocks = (query) => [document, shadow]
      .flatMap((root) => [...root.querySelectorAll('style[data-vm-sheet]')].map((style) => style.sheet).concat(root.adoptedStyleSheets ?? []))
      .flatMap((sheet) => [...sheet.cssRules].filter((rule) => rule instanceof CSSMediaRule && rule.conditionText.includes(query)))
      .flatMap((block) => [...block.cssRules].map((rule) => rule.selectorText));
    const reduced = blocks('prefers-reduced-motion');
    const noScript = blocks('scripting');
    expect(reduced.length, 'CONTROL: reduced-motion rules were written in both roots').to.be.at.least(2);
    expect(noScript.length, 'CONTROL: no-script rules were written').to.be.at.least(2);
    expect(reduced.filter((s) => !s.includes(':not([data-vm-force])')), 'every reduced rule excludes a forced root').to.deep.equal([]);
    expect(noScript.filter((s) => s.includes('data-vm-force')), 'no no-script rule mentions the force').to.deep.equal([]);
  });

  /**
   * **A `when` gate is a state** (Brian, 2026-12-12), read on what is SEEN: the computed `filter` (the host's opacity),
   * polled at every check, never an animation count (a transition from `none` to `opacity(1)` is invisible and would
   * read as movement). `dimmed` is any opacity below 1, the only thing an animating fade can show.
   */
  const dimmed = (el) => { const m = /opacity\(([\d.]+)\)/.exec(filterOf(el)); return m !== null && +m[1] < 1; };
  const gate = (below, cls) => {
    const wrap = document.createElement('div');
    if (cls) wrap.className = cls;
    host.append(wrap);
    return [mount(below, wrap, "{ keyframes: { opacity: '0, 1' }, play: 0.4, when: '.open *' }"), wrap];
  };
  const into = (el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - innerHeight / 2);

  it('when-load-matched-rests: a gate matched at load never dims at load, nor when first seen far below', async () => {
    const [near] = gate(0, 'open');
    const [far] = gate(3, 'open');
    expect(await ever(() => dimmed(near) || dimmed(far), 800), 'nothing dims while the page loads').to.equal(false);
    await until(() => far.hasAttribute('data-vm-armed'), 'the far gate to arm', 3000);
    into(far);
    expect(await ever(() => dimmed(far), 800), 'first seen far below: it was already shown').to.equal(false);
    expect(filterOf(far), 'CONTROL: it carries the host\'s played state, not no state').to.equal('opacity(1)');
  });

  it('when-load-unmatched-rests-at-start: an unmatched gate rests at its start from the first paint: no flash of its played state before it arms', async () => {
    const [el] = gate(0);
    const [control] = gate(0, 'open');
    let flashed = false;
    for (let i = 0; i < 30 && !el.hasAttribute('data-vm-armed'); i++) {
      if (filterOf(el) !== 'none' && filterOf(el) !== 'opacity(0)') flashed = true;
      await frames(1);
    }
    expect(el.hasAttribute('data-vm-armed'), 'CONTROL: it armed within the window').to.equal(true);
    expect(filterOf(control), 'CONTROL: the matched twin shows its played state before and after arming').to.equal('opacity(1)');
    expect(flashed, 'unmatched: never its played state before arming').to.equal(false);
    expect(await ever(() => filterOf(el) !== 'opacity(0)', 400), 'and still at its start after').to.equal(false);
  });

  it('when-change-unseen-waits and when-seen-never-replays: a gate changed while unseen plays on first sight, and once seen never replays on scroll', async () => {
    const [el, wrap] = gate(3);
    await until(() => el.hasAttribute('data-vm-armed'), 'the gate to arm', 3000);
    expect(filterOf(el), 'CONTROL: unmatched, it rests at its start').to.equal('opacity(0)');
    wrap.className = 'open';
    expect(await ever(() => filterOf(el) !== 'opacity(0)', 600), 'changed while unseen: it waits').to.equal(false);
    into(el);
    expect(await ever(() => dimmed(el) && filterOf(el) !== 'opacity(0)', 3000), 'CONTROL: seen, it plays (a mid value shows)').to.equal(true);
    await until(() => filterOf(el) === 'opacity(1)', 'the played state', 3000);
    window.scrollTo(0, 0);
    await frames(4);
    into(el);
    expect(await ever(() => dimmed(el), 800), 'scrolled past and back: no replay').to.equal(false);
  });

  /**
   * The reduced-motion block is made once, with the page's first motion, and every later motion's rules come after it: a
   * selector that only ties with them loses. Production is where it showed (development's selector carries more).
   */
  it('reduced motion holds every motion on the page, not only the first: a later gate opens at once, a later held one rests at its start', async () => {
    const later = "{ keyframes: { opacity: '0, 1', 'translate-x': '0, 37' }, play: 2, ease: 'linear', when: '.later-open' }";
    const first = mount(0);
    await until(() => first.hasAttribute('data-vm-motion'), 'the first motion\'s rules', 3000);
    /** In view: above the first, whose own room fills the window below it. */
    const above = (value) => {
      const added = document.createElement('div');
      added.textContent = 'x';
      added.setAttribute('data-vd-motion', value);
      host.prepend(added);
      return added;
    };
    const el = above(later);
    const held = above("{ keyframes: { opacity: '0, 1' }, play: 2.5, hold: 'start' }");
    await until(() => el.hasAttribute('data-vm-armed') && el.hasAttribute('data-vm-on') && held.hasAttribute('data-vm-on'), 'both later motions to start', 3000);
    el.classList.add('later-open');
    expect(await ever(() => dimmed(el) && filterOf(el) !== 'opacity(0)', 500), 'CONTROL: with motion allowed, the gate plays').to.equal(true);
    el.classList.remove('later-open');
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => filterOf(el) === 'opacity(0)' && el.getAnimations().length === 0, 'the closed gate to rest', 4000);
    el.classList.add('later-open');
    await frames(3);
    expect(filterOf(el), 'reduced: open at once').to.equal('opacity(1)');
    el.classList.remove('later-open');
    await frames(3);
    expect(filterOf(el), 'reduced: closed at once').to.equal('opacity(0)');
    await until(() => filterOf(held) === 'opacity(0)', 'the held motion to rest at its start', 4000);
  });

  it('reduced motion: a staggered group behind one gate opens and closes together, with no turn to wait for', async () => {
    const group = document.createElement('section');
    group.setAttribute('data-vd-motion', '{ stagger: 25 }');
    for (let i = 0; i < 3; i++) {
      const child = group.appendChild(document.createElement('p'));
      child.setAttribute('data-vd-motion', "{ keyframes: { opacity: '0, 1' }, play: 2, ease: 'linear', when: '.group-open *' }");
    }
    host.append(group);
    const all = () => [...group.children].map(filterOf);
    await until(() => [...group.children].every((child) => child.hasAttribute('data-vm-on')), 'the group to be seen', 3000);
    group.classList.add('group-open');
    expect(await ever(() => dimmed(group.children[0]) && filterOf(group.children[0]) !== 'opacity(0)' && filterOf(group.children[2]) === 'opacity(0)', 900),
      'CONTROL: with motion allowed, the last waits its turn').to.equal(true);
    group.classList.remove('group-open');
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => all().every((filter) => filter === 'opacity(0)'), 'the closed group to rest', 5000);
    group.classList.add('group-open');
    await frames(3);
    expect(all(), 'reduced: all open at once').to.deep.equal(['opacity(1)', 'opacity(1)', 'opacity(1)']);
    group.classList.remove('group-open');
    await frames(3);
    expect(all(), 'reduced: all closed at once').to.deep.equal(['opacity(0)', 'opacity(0)', 'opacity(0)']);
  });

  /** The engine is the judge of what CSS takes; the values below it reads are the CONTROL, so a report on every value fails. */
  it('development names a keyframe value the engine cannot read, bare or positioned, and none it can', async () => {
    const said = [];
    const { warn, error } = console;
    console.warn = console.error = (...args) => { said.push(args.map(String).join(' ')); };
    try {
      const good = mount(0, host, `{ keyframes: { color: 'red, oklch(0.7 0.1 200)', 'translate-y': '40, calc(1px + 2vh)', opacity: '0, 1', '--mine': 'any, thing', width: 'var(--w, 10px), 20px', blur: '4px, 0px' }, play: 0.2 }`);
      await until(() => good.hasAttribute('data-vm-motion'), 'the readable values to start', 3000);
      expect(said.filter((line) => line.includes('motion-invalid-css')), 'CONTROL').to.deep.equal([]);
      const bare = mount(0, host, `{ keyframes: { color: 'rgb(255 0 zz), red' }, play: 0.2 }`);
      const placed = mount(0, host, `{ keyframes: { 'background-color': '0% red, 50% blue, 100% rgb(0 0 qq)', opacity: '0, 1' }, play: 0.2 }`);
      await until(() => bare.hasAttribute('data-vm-motion') && placed.hasAttribute('data-vm-motion'), 'both to start', 3000);
      const named = said.filter((line) => line.includes('motion-invalid-css'));
      expect(named.map((line) => /"([^"]+)"/.exec(line)?.[1])).to.deep.equal(['rgb(255 0 zz)', 'rgb(0 0 qq)']);
    } finally {
      console.warn = warn;
      console.error = error;
    }
  });
});

/**
 * **A gate on `:hover`, with a real pointer over it.** The rule under `(hover: none)` is what a touch screen reads, so its
 * selector is read out of the sheet and asked of the hovered element: it must answer what the gate means with nothing
 * hovering, never wider. The whole selector, on the same element at the same moment, is the CONTROL and the plant: dropping
 * the `:hover` text instead (`.card.focused` for `.card:hover.focused`) answers true where false is right.
 */
describe('a hover gate', () => {
  afterEach(async () => { await resetMouse(); });
  const gated = async (when) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.cssText = 'padding: 40px; width: 200px';
    host.append(card);
    const el = mount(0, card, `{ keyframes: { opacity: '0, 1' }, play: 0.2, when: '${when}' }`);
    await until(() => el.hasAttribute('data-vm-armed') && el.hasAttribute('data-vm-on'), 'the element to arm and be seen', 3000);
    const name = el.getAttribute('data-vm-motion');
    const sheet = document.querySelector('style[data-vm-sheet="host"]').sheet;
    const selectors = (rules) => [...rules].filter((rule) => rule.selectorText?.includes(name) && rule.selectorText.startsWith(':where(')).map((rule) => rule.selectorText);
    const under = (query) => [...sheet.cssRules].filter((rule) => rule.media?.mediaText === query).flatMap((rule) => selectors(rule.cssRules));
    const plain = under('(hover: none)');
    const hovering = under('(hover: hover)');
    expect([selectors(sheet.cssRules).length, plain.length, hovering.length], `CONTROL: ${when} wrote one rule for each device`).to.deep.equal([0, 1, 1]);
    const over = async () => {
      const { left, top } = card.getBoundingClientRect();
      await sendMouse({ type: 'move', position: [Math.round(left + 10), Math.round(top + 10)] });
      await until(() => card.matches(':hover'), 'the pointer to be over the card', 3000);
    };
    return { card, el, over, touch: () => el.matches(plain[0]), pointer: () => el.matches(hovering[0]) };
  };

  it('alone: it plays under the pointer, runs back when it leaves, and never holds where nothing hovers', async () => {
    const { el, over, touch, pointer } = await gated('.card:hover *');
    expect(matchMedia('(hover: hover)').matches, 'CONTROL: this browser hovers').to.equal(true);
    expect([touch(), pointer(), filterOf(el)]).to.deep.equal([false, false, 'opacity(0)']);
    await over();
    expect([touch(), pointer()], 'hovered').to.deep.equal([false, true]);
    await until(() => filterOf(el) === 'opacity(1)', 'the hovered state', 3000);
    await resetMouse();
    await until(() => filterOf(el) === 'opacity(0)', 'back at rest', 3000);
  });

  /** What the element shows, not what a selector answers: a rule that held on both devices kept this one played while hovered. */
  it('"not hovered": it rests under the pointer and plays when the pointer leaves', async () => {
    const { el, over } = await gated('.card:not(:hover) *');
    await until(() => filterOf(el) === 'opacity(1)', 'CONTROL: played while nothing hovers', 3000);
    await over();
    await until(() => filterOf(el) === 'opacity(0)', 'at rest while hovered', 3000);
    await resetMouse();
    await until(() => filterOf(el) === 'opacity(1)', 'played again', 3000);
  });

  it('"not hovered" from a server\'s sheet: the same, with no motion script on the page', async () => {
    const page = document.implementation.createHTMLDocument('');
    page.body.innerHTML = `<div class="card" style="padding: 40px; width: 200px"><p data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.2, when: '.card:not(:hover) *' }">x</p></div>`;
    expect(renderHostMotion(page, { wire: [motionHost, intersection] }).rendered, 'CONTROL: served').to.equal(1);
    const frame = document.createElement('iframe');
    frame.srcdoc = `<!doctype html>${page.documentElement.outerHTML}`;
    await new Promise((resolve) => { frame.onload = resolve; host.append(frame); });
    const el = frame.contentDocument.querySelector('p');
    const shown = () => frame.contentWindow.getComputedStyle(el).filter;
    await until(() => shown() === 'opacity(1)', 'CONTROL: played while nothing hovers', 3000);
    const { left, top } = frame.getBoundingClientRect();
    await sendMouse({ type: 'move', position: [Math.round(left + 40), Math.round(top + 40)] });
    await until(() => frame.contentDocument.querySelector('.card').matches(':hover'), 'the pointer to be over the card', 3000);
    await until(() => shown() === 'opacity(0)', 'at rest while hovered', 3000);
  });

  it('beside another state: a list keeps the other, a compound of the two never holds, and "not hovered" holds', async () => {
    for (const [when, bare, marked] of [
      ['.card:hover *, .card.focused *', false, true],
      ['.card:hover.focused *', false, false],
      ['.card:not(:hover) *', true, true],
    ]) {
      const { card, over, touch, pointer } = await gated(when.replaceAll("'", ''));
      await over();
      expect(touch(), `${when}, hovered`).to.equal(bare);
      card.classList.add('focused');
      expect(touch(), `${when}, hovered and focused`).to.equal(marked);
      expect(pointer(), `CONTROL: ${when}, the whole selector`).to.equal(!when.includes(':not('));
      await resetMouse();
      card.remove();
    }
  });
});
