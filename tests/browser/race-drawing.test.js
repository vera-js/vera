/**
 * **The race's drawing check reads what an engine draws** (bench/drawing.mjs): two pages of the same markup read equal, moving
 * parts and a closed shadow root included, and one planted difference of each kind is named. `tests/race-drawing.test.mjs`
 * holds the comparison and that every race asks it.
 */
import { expect } from '@esm-bundle/chai';
import { apart, EACH, keepRoots, readDrawing } from '../../bench/drawing.mjs';
import { ON } from './engine.js';

const native = Element.prototype.attachShadow;
let box;
beforeEach(() => {
  keepRoots();
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  Element.prototype.attachShadow = native;
  delete window.raceRoots;
  for (const planted of document.head.querySelectorAll('style')) if (planted.textContent.includes('data-race-planted')) planted.remove();
});

const SHEET = `@keyframes turn{to{transform:rotate(360deg)}}@keyframes grow{to{width:80px}}
  b{display:inline-block;width:20px;height:20px}.turning{animation:turn 1s linear infinite}.growing{animation:grow 60s forwards}
  p::after{content:"·";color:teal}`;
/** A page of the race: light markup, one open and one closed shadow root, an endless animation and a long one with an end. */
const build = () => {
  box.innerHTML = `<style>${SHEET}</style><p>Light</p><ul>${'<li>Row</li>'.repeat(20)}</ul><x-open></x-open><x-closed></x-closed><p class="last">End</p>`;
  for (const mode of ['open', 'closed']) box.querySelector(`x-${mode}`).attachShadow({ mode }).innerHTML = `<style>${SHEET}</style><b class="turning" part="${mode}"></b><b class="growing"></b><p>In ${mode}</p>`;
};
const read = async (plant) => {
  build();
  const got = await readDrawing({ each: EACH, plant });
  /** The runner's page holds nothing else of ours, but keep to the box. */
  return got;
};

it('two pages of one markup draw the same, through both kinds of shadow root, with every animation at rest', async () => {
  const [one, two] = [await read(), await read()];
  expect(apart(one, two).found, ON).to.deep.equal([]);
  expect(one.roots, 'the closed root was entered').to.equal(2);
  const at = (end) => one.elements.find((each) => each.at.endsWith(end));
  expect(at('b.growing').box[2], 'a long animation stands at its end').to.equal(80);
  expect(at('b[part="closed"].turning').styles[''].transform, 'an endless one at its start').to.equal('matrix(1, 0, 0, 1, 0, 0)');
  const rows = one.elements.filter((each) => each.name === 'li');
  expect([rows.length, rows.filter((each) => each.styles).length], 'of 20 alike, three from each end are read for style').to.deep.equal([20, 6]);
});

it('a sheet carried in a style element reads as the same sheet adopted, and one that is gone does not', async () => {
  const page = async (carry) => {
    box.innerHTML = '<x-sheet></x-sheet>';
    const root = box.firstChild.attachShadow({ mode: 'open' });
    root.innerHTML = '<p>Row</p>';
    carry(root);
    return readDrawing({ each: EACH });
  };
  const inside = await page((root) => (root.prepend(document.createElement('style')), (root.firstChild.textContent = SHEET)));
  const adopted = await page((root) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(SHEET);
    root.adoptedStyleSheets = [sheet];
  });
  expect(apart(inside, adopted).found, ON).to.deep.equal([]);
  expect(apart(inside, await page(() => {})).found.map((each) => each.property), ON).to.include('::after content');
});

it('a message still in the announcer\'s hidden region is not compared, and the region is', async () => {
  const region = (inside, style = '') => {
    build();
    box.insertAdjacentHTML('beforeend', `<div data-vera-announce="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;${style}">${inside}</div>`);
    return readDrawing({ each: EACH });
  };
  const spoken = await region('<div>Saved</div>');
  expect(apart(spoken, await region('')).found, ON).to.deep.equal([]);
  expect(apart(spoken, await region('', 'color:rgb(1, 2, 3)')).found.map((each) => each.property), ON).to.include('color');
});

for (const [plant, kind, property] of [
  ['style', 'style', 'color'],
  ['shadow', 'style', 'color'],
  ['pseudo', 'pseudo', '::before content'],
  ['missing', 'element', null],
  ['text', 'text', 'text'],
  ['box', 'box', 'box'],
])
  it(`planted: ${plant}, is named`, async () => {
    const { found } = apart(await read(), await read(plant));
    const named = found.filter((each) => each.kind === kind && (property === null || each.property === property));
    expect(named.length, `${ON}: ${JSON.stringify(found.slice(0, 3))}`).to.be.greaterThan(0);
    if (plant === 'shadow') expect(named[0].at).to.contain('#shadow');
    if (plant === 'missing') expect(named[0].property).to.match(/^\d+ elements, \d+ here$/);
  });
