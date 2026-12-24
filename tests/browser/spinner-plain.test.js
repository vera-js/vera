/**
 * **The plain spinner (`@vera-components/spinner/plain`) in the three engines.** The first group runs over both forms, `<vera-spinner>` and
 * `<span data-vera-spinner>`; the second is the plain form's own, how it hears that one is there, with nothing watching the page. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/spinner/dist/development/vera-spinner.js';
import { adopt } from '../../packages/components/spinner/dist/development/vera-spinner-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/spinner/dist/vera-spinner.css', import.meta.url).href}">`;
document.head.insertAdjacentHTML('beforeend', LINK);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};
const said = (root = document) => [...root.querySelectorAll('[data-vera-announce="polite"] > *')].map((line) => line.textContent);
const hears = (words, root) => until(() => said(root).includes(words), () => `${ON}: "${words}" said, of ${JSON.stringify(said(root))}`, 4000);
let sentinels = 0;
/** Past the settle window of all that came before: two spinners, one after the other, each with words of its own, are said after it. */
const past = async () => {
  for (let i = 0; i < 2; i++) {
    const words = `Sentinel ${++sentinels}`;
    await mount(`<i data-vera-spinner data-vera-wait="${words}"></i>`);
    await hears(words);
  }
};
const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
const READ = ['inlineSize', 'blockSize', 'borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderBottomColor', 'borderTopLeftRadius', 'verticalAlign', 'animationName', 'animationDuration', 'animationTimingFunction'];
const look = (node) => {
  const style = getComputedStyle(node);
  /** The first of a list: beside its turn the plain one has an animation of nothing. */
  return READ.map((name) => (name.startsWith('animation') ? style[name].split(', ')[0] : style[name]));
};
const TURNS = ['vera-spinner-turn', 'vera-spinner-pulse'];

const FORMS = [
  { form: 'the tag', html: (words, done, more = '') => `<vera-spinner label="${words}" ${done ? `done-label="${done}"` : ''} ${more}></vera-spinner>`, words: 'label', arc: (host) => host.querySelector('[data-vera-part="arc"]') },
  { form: 'the plain form', html: (words, done, more = '') => `<span data-vera-spinner data-vera-wait="${words}" ${done ? `data-vera-done="${done}"` : ''} ${more}></span>`, words: 'data-vera-wait', arc: (host) => host },
];

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

/** Each row has words of its own: the same words again within a load's grace are the same load to `announce`, and not said again. */
for (const [at, { form, html, words, arc }] of FORMS.entries())
  describe(`a spinner: ${form}`, () => {
    it('it turns, and its words are said once for two of them, its done words when the last one goes', async () => {
      const wrap = await mount(html(`Rows ${at}`, `Rows here ${at}`) + html(`Rows ${at}`, `Rows here ${at}`));
      expect(TURNS, ON).to.include(getComputedStyle(arc(wrap.firstElementChild)).animationName.split(', ')[0]);
      await hears(`Rows ${at}`);
      wrap.firstElementChild.remove();
      await past();
      expect(said().filter((line) => line.startsWith('Rows') && line.endsWith(at)), `${ON}: one still turns`).to.deep.equal([`Rows ${at}`]);
      wrap.firstElementChild.remove();
      await hears(`Rows here ${at}`);
      expect(said().filter((line) => line === `Rows ${at}`), ON).to.have.length(1);
    });

    it('one gone inside the settle window, and one in a busy owner, say nothing (CONTROL: one beside them is said)', async () => {
      const wrap = await mount(`${html(`Fast ${at}`)}<p aria-busy="true">${html(`Owned ${at}`)}</p>${html(`Beside ${at}`)}`);
      await frame();
      wrap.firstElementChild.remove();
      await hears(`Beside ${at}`);
      await past();
      expect(said().filter((line) => line === `Fast ${at}` || line === `Owned ${at}`), ON).to.deep.equal([]);
    });

    it('new words while it turns are said', async () => {
      const host = (await mount(html(`First ${at}`))).firstElementChild;
      await hears(`First ${at}`);
      host.setAttribute(words, `Second ${at}`);
      await hears(`Second ${at}`);
    });
  });

describe('the plain spinner', () => {
  it('looks as the tag\'s arc does, with its tokens, under reduced motion and at rest', async () => {
    for (const reducedMotion of [null, 'reduce']) {
      await emulateMedia({ reducedMotion });
      try {
        const wrap = await mount(FORMS.map(({ html }) => html('Look', '', 'style="--vera-spinner-size:2em;--vera-spinner-width:3px;--vera-spinner-color:rgb(1, 2, 3)"')).join(''));
        const [inTag, plain] = FORMS.map(({ arc }, i) => arc(wrap.children[i]));
        expect(look(plain), `${ON}: ${reducedMotion}`).to.deep.equal(look(inTag));
        expect(look(plain)[8], `${ON}: CONTROL`).to.equal(TURNS[reducedMotion === 'reduce' ? 1 : 0]);
        wrap.remove();
      } finally {
        await emulateMedia({ reducedMotion: null });
      }
    }
  });

  it('one hidden when it is added is said when it is shown; one put back in the same step is one load', async () => {
    const wrap = await mount('<section hidden><i data-vera-spinner data-vera-wait="Shown late"></i></section><i data-vera-spinner data-vera-wait="Moved" data-vera-done="Moved done"></i>');
    const moved = wrap.lastElementChild;
    await hears('Moved');
    moved.remove();
    wrap.append(moved);
    await past();
    expect(said().filter((line) => line.startsWith('Moved') || line === 'Shown late'), ON).to.deep.equal(['Moved']);
    wrap.firstElementChild.hidden = false;
    await hears('Shown late');
  });

  it('a spinner that always stands there begins and ends by its attribute; "false" is not waiting', async () => {
    const spinner = (await mount('<i data-vera-spinner data-vera-wait="false"></i>')).firstElementChild;
    await past();
    /** Its turn began long ago. */
    spinner.setAttribute('data-vera-wait', 'Toggled');
    await hears('Toggled');
    spinner.setAttribute('data-vera-done', 'Toggled done');
    spinner.setAttribute('data-vera-wait', 'false');
    await hears('Toggled done');
    expect(said().filter((line) => line === 'Loading' || line === 'false'), `${ON}: nothing was said of it before`).to.deep.equal([]);
  });

  it('with data-vera-look="none" nothing is drawn, and its words are said', async () => {
    const spinner = (await mount('<i data-vera-spinner data-vera-look="none" data-vera-wait="Unseen"></i>')).firstElementChild;
    expect(getComputedStyle(spinner).borderTopStyle, ON).to.equal('none');
    await hears('Unseen');
  });

  it('in a shadow root with adopt(root) it is said (CONTROL: with no adopt, not)', async () => {
    const wrap = await mount('<section></section><section></section>');
    const [bare, adopted] = [...wrap.children].map((host) => host.attachShadow({ mode: 'open' }));
    for (const root of [bare, adopted]) root.innerHTML = LINK;
    adopt(adopted);
    adopt(adopted);
    bare.append((await mount('<i data-vera-spinner data-vera-look="none"></i>')).firstElementChild);
    /** Added after, so each is heard and not found. */
    for (const [root, words] of [[bare, 'Bare root'], [adopted, 'Adopted root']]) root.append(Object.assign(document.createElement('p'), { innerHTML: `<i data-vera-spinner data-vera-wait="${words}"></i>` }));
    await hears('Adopted root');
    await past();
    expect(said().includes('Bare root'), `${ON}: CONTROL`).to.equal(false);
  });
});
