/**
 * **The tags of the components that are a look alone** (`@vera-components/badge/kit` and sixteen more) look as the marked elements do. A tag's
 * CSS is made from the mark's sheet (`scripts/component-kit-look.mjs`), and there the rules weigh something where the sheet's weigh nothing, so
 * two can change places: every computed value of a few states of each is read in both forms. CONTROLS: a rule planted on each tag is seen, and
 * a filter chip answers a press at its edge, which no computed value shows.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';
import { sendMouse } from '@web/test-runner-commands';

wire([styles]);

const NAMES = ['avatar-group', 'badge', 'breadcrumb', 'card', 'chip', 'code', 'color-swatch', 'disclosure', 'empty-state', 'meter', 'nav', 'pagination', 'separator', 'skeleton', 'stat', 'steps', 'textarea', 'timeline'];
const ITEMS = '<li data-vera-status="complete"><a href="#a">a</a></li><li hidden>b</li><li aria-current="step">c <span data-vera-part="note">n</span><span data-vera-part="note" hidden>o</span><span data-vera-part="note" hidden="until-found">p</span></li><li data-vera-status="error" aria-current="true">d</li>';
const FACES = '<li hidden>z</li><li><b>a</b></li><li><b>b</b></li><li><button type="button">+4</button></li>';
const LINKS = '<li><a href="#a">a</a></li><li><details open><summary>g</summary><ul><li><a href="#b" aria-current="page">b</a></li></ul></details></li><li><details><summary>h</summary><ul><li><a href="#c" aria-current="page">c</a></li></ul></details></li>';
/** `[marked, tag]`: the same content, the mark on the element or the tag around it (or in its place). */
const around = (name, element, inside, marks = '', attributes = '', own = '') => [`<${element} data-vera-${name}${marks} ${own}>${inside}</${element}>`, `<vera-${name} ${attributes}><${element} ${own}>${inside}</${element}></vera-${name}>`];
const instead = (name, inside, marks = '', attributes = '') => [`<span data-vera-${name}${marks}>${inside}</span>`, `<vera-${name} ${attributes}>${inside}</vera-${name}>`];
const STATES = {
  'avatar-group': [around('avatar-group', 'ul', FACES), around('avatar-group', 'ul', FACES, ' data-vera-shape="rounded"', 'shape="rounded"', 'dir="rtl"')],
  badge: ['accent', 'danger'].flatMap((tone) => [instead('badge', 'x', `="${tone}"`, `variant="${tone}"`), instead('badge', 'x', `="${tone}" data-vera-appearance="filled"`, `variant="${tone}" appearance="filled"`), instead('badge', 'x', `="${tone}" data-vera-appearance="outlined"`, `variant="${tone}" appearance="outlined"`)]),
  breadcrumb: [around('breadcrumb', 'nav', `<ol>${LINKS}</ol>`), around('breadcrumb', 'nav', '<ol><li hidden>z</li><li><a href="#a">a</a></li><li><a href="#b" aria-current="page">b</a></li></ol>', ' data-vera-divider="slash"', 'divider="slash"')],
  card: [instead('card', '<b data-vera-part="media" hidden>m</b><b data-vera-part="header" hidden>h</b><b data-vera-part="header" hidden="until-found">h</b><b data-vera-part="media">m</b><h3 data-vera-part="title"><a data-vera-part="link" href="#a">t</a></h3><p>w</p><b data-vera-part="footer" hidden>f</b><b data-vera-part="footer"><button type="button">s</button></b>', '="raised"', 'variant="raised"')],
  chip: [
    instead('chip', '<b data-vera-part="start">s</b>a<button type="button" aria-label="Remove a"></button>'),
    ...['checked', 'disabled', 'checked disabled'].map((how) => [`<label data-vera-chip><input type="checkbox" ${how}> a</label>`, `<vera-chip><label><input type="checkbox" ${how}> a</label></vera-chip>`]),
  ],
  code: [['<div data-vera-code><code>a</code><pre>b <code>c</code></pre></div>', '<vera-code><code>a</code><pre>b <code>c</code></pre></vera-code>']],
  'color-swatch': [around('color-swatch', 'button', '', '', '', 'aria-pressed="true"'), around('color-swatch', 'label', '<input type="radio" checked> a'), around('color-swatch', 'label', '<input type="checkbox" disabled> a')],
  disclosure: [
    around('disclosure', 'details', '<summary><b>a</b></summary><p>b</p>', '="box"', 'variant="box"', 'open'),
    around('disclosure', 'details', '<summary hidden>a</summary><p>b</p>', '', '', 'open'),
    ['<div data-vera-accordion><details hidden><summary>z</summary></details><details><summary>a</summary></details><details open><summary>b</summary><p>c</p></details></div>', '<vera-disclosure accordion><details hidden><summary>z</summary></details><details><summary>a</summary></details><details open><summary>b</summary><p>c</p></details></vera-disclosure>'],
  ],
  'empty-state': [instead('empty-state', '<b data-vera-part="icon" hidden>i</b><b data-vera-part="actions" hidden>x</b><b data-vera-part="actions" hidden="until-found">x</b><b data-vera-part="icon">i</b><h3>a</h3><p>b</p><b data-vera-part="actions"><button type="button">c</button></b>')],
  meter: [around('meter', 'meter', '', '', '', 'value=".5"'), around('meter', 'meter', '', '', '', 'min="0" max="9" low="3" high="6" optimum="9" value="1"')],
  nav: [around('nav', 'nav', `<ul>${LINKS}</ul>`), around('nav', 'nav', `<ul>${LINKS}</ul>`, ' data-vera-orientation="horizontal"', 'orientation="horizontal"')],
  pagination: [around('pagination', 'nav', '<ul><li><a href="#a">1</a></li><li><a href="#b" aria-current="page">2</a></li><li hidden>x</li><li><a>3</a></li><li><button type="button" disabled>4</button></li><li><button type="button" hidden>5</button></li></ul><form><select><option>10</option></select><input type="number"><button type="button">Go</button></form>'), around('pagination', 'nav', '<ol hidden><li>x</li></ol><form hidden><input></form><p>x</p>')],
  separator: [instead('separator', 'or'), instead('separator', '', '="vertical"', 'orientation="vertical"'), ['<hr data-vera-separator>', '<vera-separator></vera-separator>']],
  skeleton: [instead('skeleton', '<i>x</i>'), instead('skeleton', '', '="text"', 'shape="text"'), instead('skeleton', '', '="circle"', 'shape="circle"')],
  stat: [around('stat', 'dl', '<div><dt>a</dt><dd>1</dd><dd data-vera-part="change" data-vera-trend="up">b</dd></div><div><dt>c</dt><dd data-vera-part="change" data-vera-trend="flat">d</dd><dd data-vera-part="change" data-vera-trend="up" hidden>e</dd></div><div hidden><dt>f</dt></div><div hidden="until-found"><dt>g</dt></div>'), around('stat', 'dl', '<div><dt>a</dt></div>', '', '', 'hidden'), around('stat', 'dl', '<div><dd data-vera-part="change" data-vera-trend="down">b</dd></div>', ' data-vera-sense="inverse"', 'sense="inverse"')],
  steps: [around('steps', 'ol', ITEMS), around('steps', 'ol', ITEMS, ' data-vera-orientation="vertical"', 'orientation="vertical"')],
  textarea: [around('textarea', 'textarea', 'x', '="lg" data-vera-autosize', 'scale="lg" autosize', 'rows="3"'), around('textarea', 'textarea', 'x', '', '', 'aria-invalid="true" disabled')],
  timeline: [around('timeline', 'ol', ITEMS), around('timeline', 'ol', ITEMS, ' data-vera-align="alternate"', 'align="alternate"')],
};
/** The browser's own for the element that a tag stands in place of: an `<hr>`'s clip, and a block's direction set apart. */
const OWN = /^(?:overflow|unicode-bidi)/;

const stage = document.body.appendChild(document.createElement('div'));
stage.style.cssText = 'inline-size: 700px';
/** Every value of each element in the stage but a tag that only goes around. Of one that isn't shown, that it isn't: its other values draw nothing. */
const read = (html, name, around) => {
  stage.innerHTML = html;
  for (const animation of document.getAnimations()) {
    animation.pause();
    animation.currentTime = 300;
  }
  const out = [];
  for (const el of stage.querySelectorAll('*')) {
    if (around && el.localName === `vera-${name}`) continue;
    if (el.parentElement.closest('[data-unseen]')) continue;
    if (getComputedStyle(el).display === 'none') {
      el.dataset.unseen = '';
      out.push(`${el.localName} display: none`);
      continue;
    }
    for (const part of [null, '::before', '::after']) {
      const computed = getComputedStyle(el, part);
      for (const property of computed) if (!property.startsWith('--') && !OWN.test(property)) out.push(`${el.localName.replace(`vera-${name}`, 'it')}${part ?? ''} ${property}: ${computed.getPropertyValue(property)}`);
    }
  }
  return out;
};
/** What differs between a state's two forms. */
const differing = (name, [marked, tag]) => {
  /** A chip's label has no box in the tag, and `<vera-code>` has none itself. */
  const labels = name === 'chip' && marked.startsWith('<label');
  const goesAround = !labels && new RegExp(`^<vera-${name} [^>]*><(?:ul|ol|nav|button|label|details|meter|dl|textarea)\\b`).test(tag) && !tag.includes(' accordion');
  const one = read(marked, name, false).map((line) => line.replace(/^(?:hr|span)(?=::| )/, 'it'));
  let two = read(tag, name, goesAround).map((line) => line.replace(/^(?:hr|span)(?=::| )/, 'it'));
  let first = one;
  if (labels) {
    first = one.map((line) => line.replace(/^label(?=::| )/, 'it'));
    two = two.filter((line) => !/^label(?:::| )/.test(line));
  }
  const box = (line) => /^(?:div|it)(?:::| )/.test(line);
  if (name === 'code') return [first.filter((line) => !box(line)), two.filter((line) => !box(line))];
  if (tag.includes(' accordion')) return [first.map((line) => (box(line) ? line.replace(/^div/, 'it') : line)), two];
  return [first, two];
};

describe('the look-alone tags beside their marks', () => {
  before(async () => {
    for (const name of NAMES) {
      const css = await (await fetch(`/packages/components/${name}/dist/vera-${name}.css`)).text();
      const link = document.head.appendChild(document.createElement('style'));
      link.textContent = css;
      expect(link.sheet.cssRules.length, `${name}.css`).to.be.above(0);
      await import(`/packages/components/${name}/kit/vera-${name}.js`);
    }
  });
  after(() => stage.remove());

  for (const name of NAMES)
    it(`<vera-${name}>: ${STATES[name].length} states as marked, and a planted rule is seen`, () => {
      for (const state of STATES[name]) {
        const [marked, tag] = differing(name, state);
        expect(marked.length, 'values read').to.be.above(state[0].includes('<dl data-vera-stat hidden') ? 0 : 600);
        expect(tag.length, state[1]).to.equal(marked.length);
        expect(tag.filter((line, i) => line !== marked[i]).slice(0, 5), state[1]).to.deep.equal([]);
      }
      const plant = document.head.appendChild(document.createElement('style'));
      plant.textContent = `vera-${name}, vera-${name} * { letter-spacing: 3px }`;
      const [marked, tag] = differing(name, STATES[name][0]);
      plant.remove();
      expect(tag.some((line, i) => line !== marked[i]), 'the planted rule').to.equal(true);
    });

  it('a press 3 px inside the edge of a filter chip toggles it, as on a marked one', async () => {
    for (const html of STATES.chip[1].map((one) => one.replace(' checked', ''))) {
      stage.innerHTML = html;
      const box = stage.querySelector('input');
      const { left, top, height } = stage.firstElementChild.getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(left + 3), Math.round(top + height / 2)] });
      expect(box.checked, html).to.equal(true);
    }
  });
});
