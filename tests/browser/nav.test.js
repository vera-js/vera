/**
 * **@vera-components/nav in the engines**: the look on its own lists at each depth and on no other, the current page told by more
 * than color, a closed group that holds it, and the top bar.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import '../../packages/components/nav/dist/development/vera-nav.js';
import { ON } from './engine.js';

let box;
const place = (markup) => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:300px;font:16px/1.25 sans-serif';
  box.innerHTML = markup;
  return box;
};
const style = (node, pseudo) => getComputedStyle(node, pseudo);
const weight = (node) => Number(style(node).fontWeight);
afterEach(async () => {
  box.remove();
  await emulateMedia({ forcedColors: 'none' });
});

const GROUPS = (attributes, open) => `<nav ${attributes} aria-label="Docs"><ul>
  <li><a id="plain" href="#a">A</a></li>
  <li><details ${open}><summary id="one">One</summary><ul>
    <li><details open><summary>Two</summary><ul><li><a id="deep" href="#d" aria-current="page">Deep</a></li></ul></details></li>
  </ul></details></li>
  <li><div><ul id="theirs"><li><a id="other" href="#o">Other</a></li></ul></div></li></ul></nav>`;

it('serves its lists at each depth, and not a list inside something else in an item (CONTROL: an unmarked nav is not served)', () => {
  place(GROUPS('data-vera-nav', 'open'));
  const flex = (id) => style(box.querySelector(id)).display;
  expect([flex('#plain'), flex('#deep')], `${ON}: served`).to.deep.equal(['flex', 'flex']);
  expect(flex('#other'), `${ON}: the author's own list`).to.not.equal('flex');
  expect(style(box.querySelector('#theirs')).listStyleType, `${ON}: and its bullets`).to.not.equal('none');
  box.remove();
  place(GROUPS('', 'open'));
  expect(flex('#plain'), `${ON}: CONTROL, unmarked`).to.not.equal('flex');
  box.remove();
  place(GROUPS('data-vera-nav data-vera-look="none"', 'open'));
  expect(flex('#plain'), `${ON}: look none`).to.not.equal('flex');
});

it('the current page has an edge and a weight; a closed group holding it has them on its summary, an open one does not', () => {
  for (const open of ['open', '']) {
    place(GROUPS('data-vera-nav', open));
    const [plain, one, deep] = ['#plain', '#one', '#deep'].map((id) => box.querySelector(id));
    const edge = (node) => style(node).borderInlineStartColor;
    expect(weight(plain), `${ON}: CONTROL`).to.be.below(600);
    if (open) {
      expect(weight(deep), `${ON}: current`).to.equal(600);
      expect(edge(deep), `${ON}: its edge`).to.not.equal(edge(plain));
    }
    expect(weight(one), `${ON}: the group, ${open || 'closed'}`).to.equal(open ? 400 : 600);
    expect(edge(one) === edge(plain), `${ON}: its edge, ${open || 'closed'}`).to.equal(Boolean(open));
    box.remove();
  }
  place('');
});

it('in forced colors only the current page has an edge to see (CONTROL: forced colors are on)', async function () {
  await emulateMedia({ forcedColors: 'active' });
  if (!matchMedia('(forced-colors:active)').matches) this.skip();
  place(GROUPS('data-vera-nav', 'open') + '<i id="canvas" style="forced-color-adjust:none;color:Canvas"></i>');
  const canvas = style(box.querySelector('#canvas')).color;
  const edge = (id) => style(box.querySelector(id)).borderInlineStartColor;
  expect(edge('#plain'), `${ON}: a plain row's edge is the page's color`).to.equal(canvas);
  expect(edge('#one'), `${ON}: an open group's too`).to.equal(canvas);
  expect(edge('#deep'), `${ON}: the current one's is not`).to.not.equal(canvas);
});

it('each row is a 24px target at least, the marker is ours alone, and horizontal is one row', () => {
  place(`${GROUPS('data-vera-nav', 'open')}<nav data-vera-nav data-vera-orientation="horizontal" aria-label="Top"><ul><li><a href="#x">X</a></li><li><a href="#y">Y</a></li></ul></nav>`);
  for (const row of box.querySelectorAll('#plain,#one,#deep')) expect(row.getBoundingClientRect().height, `${ON}: ${row.id}`).to.be.at.least(24);
  expect(style(box.querySelector('#one')).listStyleType, `${ON}: no engine marker`).to.equal('none');
  expect(style(box.querySelector('#one'), '::after').content, `${ON}: our chevron`).to.equal('""');
  const [x, y] = box.querySelectorAll('nav:last-child a');
  expect(x.getBoundingClientRect().top, `${ON}: one row`).to.be.closeTo(y.getBoundingClientRect().top, 0.5);
});

it('a list or a row the page hides stays hidden (CONTROL: it shows first)', () => {
  place('<nav data-vera-nav aria-label="N"><ul id="list"><li><a id="row" href="#x">X</a></li></ul></nav>');
  for (const id of ['#row', '#list']) {
    const node = box.querySelector(id);
    expect(style(node).display, `${ON}: CONTROL ${id}`).to.equal('flex');
    node.hidden = true;
    expect(style(node).display, `${ON}: ${id}`).to.equal('none');
  }
});
