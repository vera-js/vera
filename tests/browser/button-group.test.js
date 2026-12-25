/** **@vera-components/button-group in the engines**: which buttons attach, what stays on top of what, and the opt-in toggles. */
import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/button/dist/development/vera-button.js';
import { adopt } from '../../packages/components/button-group/dist/development/vera-button-group.js';
import { legible } from './legible.js';
import { until } from './until.js';

wire([renderer]);

let box;
const place = (markup) => {
  box.innerHTML = markup;
  return [...box.querySelectorAll('button,a,[role="button"]')];
};
const corners = (el) => {
  const style = getComputedStyle(el);
  return ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map((name) => parseFloat(style[name]) > 0);
};
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = '';
  const look = document.createElement('style');
  /** In the looks' own layer, as another component's look is. */
  look.textContent = '@layer vera{:where(.round){border:1px solid;border-radius:8px}}';
  document.head.append(look);
  box.look = look;
});
afterEach(() => {
  box.look.remove();
  box.remove();
});

describe('button-group: look', () => {
  it('squares the inner corners of direct and one-level buttons, and none deeper', () => {
    const [first, middle, deep, last] = place(
      `<div role="group" aria-label="g" data-vera-button-group><button class="round">a</button><span><a class="round" href="#x">b</a><i><button class="round">deep</button></i></span><span class="round" role="button" tabindex="0">c</span></div>`,
    );
    expect(corners(first)).to.deep.equal([true, false, false, true]);
    expect(corners(middle)).to.deep.equal([false, false, false, false]);
    expect(corners(last)).to.deep.equal([false, true, true, false]);
    expect(corners(deep), 'CONTROL: a button deeper in keeps its own').to.deep.equal([true, true, true, true]);
    expect(middle.getBoundingClientRect().left - first.getBoundingClientRect().right, 'one shared line').to.be.closeTo(-1, 0.1);
  });

  it('attaches real <vera-button>s whichever sheet was adopted first (CONTROL: outside a group one keeps its corners)', async () => {
    const markup = '<vera-button id="alone"><button>x</button></vera-button><div role="group" aria-label="g" data-vera-button-group><vera-button><button>a</button></vera-button><vera-button><button>b</button></vera-button><vera-button><button>c</button></vera-button></div>';
    for (const first of ['the group', 'the button']) {
      const root = box.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
      if (first === 'the group') adopt(root);
      root.innerHTML = markup;
      await until(() => root.querySelector('#alone > button').hasAttribute('data-vera-button'), `${first} first: the buttons upgraded`, 3000);
      await until(() => root.adoptedStyleSheets.length === (first === 'the group' ? 2 : 1), `${first} first: the button's own sheet`, 3000);
      if (first === 'the button') adopt(root);
      expect(root.adoptedStyleSheets.length, `${first} first: CONTROL, both sheets`).to.equal(2);
      const [alone, a, b, c] = root.querySelectorAll('button');
      expect(corners(alone), `${first} first: CONTROL`).to.deep.equal([true, true, true, true]);
      expect([a, b, c].map(corners), `${first} first`).to.deep.equal([[true, false, false, true], [false, false, false, false], [false, true, true, false]]);
      expect(b.getBoundingClientRect().left - a.getBoundingClientRect().right, `${first} first: one shared line`).to.be.closeTo(-1, 0.1);
    }
  });

  it('a <vera-button> in a panel beside a trigger keeps its own corners and margin (CONTROL: the trigger is squared)', async () => {
    place('<div role="group" aria-label="g" data-vera-button-group><vera-button><button>a</button></vera-button><span><button id="trigger" class="round">more</button><div id="panel"><vera-button id="deep"><button>x</button></vera-button></div></span></div>');
    const deep = box.querySelector('#deep > button');
    await until(() => deep.hasAttribute('data-vera-button'), 'the panel\'s button to upgrade', 3000);
    expect(corners(box.querySelector('#trigger')), 'CONTROL').to.deep.equal([false, true, true, false]);
    expect(corners(deep)).to.deep.equal([true, true, true, true]);
    expect(getComputedStyle(deep).marginLeft).to.equal('0px');
  });

  it('turns with the direction and with vertical', () => {
    const group = (attributes) => `<div role="group" aria-label="g" data-vera-button-group ${attributes}><button class="round">a</button><button class="round">b</button></div>`;
    expect(corners(place(group('dir="rtl"'))[0])).to.deep.equal([false, true, true, false]);
    expect(corners(place(group('data-vera-orientation="vertical"'))[0])).to.deep.equal([true, true, false, false]);
  });

  it('a pressed button of the page has a tint and an edge, and a <vera-button> its own look (CONTROL: outside a group the page\'s has none)', async () => {
    const vera = '<vera-button appearance="filled"><button aria-pressed="true">v</button></vera-button>';
    const [off, on, inside, out, outside] = place(`<div role="group" aria-label="g" data-vera-button-group><button aria-pressed="false">a</button><button aria-pressed="true">b</button>${vera}</div><button aria-pressed="true">c</button>${vera}`);
    await until(() => outside.hasAttribute('data-vera-button') && inside.hasAttribute('data-vera-button'), 'both are drawn', 2000);
    const look = (node) => [getComputedStyle(node).backgroundColor, getComputedStyle(node).boxShadow];
    expect(look(off), 'CONTROL: off, and outside').to.deep.equal(look(out));
    expect(look(on)[0], 'a tint').to.not.equal(look(off)[0]);
    expect([legible(on), legible(off)[1], getComputedStyle(on).color === getComputedStyle(off).color], 'the edge, and its words').to.deep.equal([[true, true], false, true]);
    expect(look(inside), 'its own look').to.deep.equal(look(outside));
  });

  it('on a background of the page\'s a pressed button keeps words that can be read, and shows the edge', () => {
    box.look.textContent += 'button{background:#fff}';
    const [, on] = place('<div role="group" aria-label="g" data-vera-button-group style="color-scheme:light"><button aria-pressed="false">a</button><button aria-pressed="true">b</button></div>');
    expect(getComputedStyle(on).backgroundColor, 'CONTROL: the page\'s').to.equal('rgb(255, 255, 255)');
    expect(legible(on)).to.deep.equal([true, true]);
  });

  it('a hovered button stays under a header outside the group', async () => {
    const [button] = place(
      '<div style="position:relative"><div role="group" aria-label="g" data-vera-button-group><button class="round">aaaa</button><button>b</button></div><div id="over" style="position:absolute;inset:0 auto 0 0;inline-size:20px"></div></div>',
    );
    const r = button.getBoundingClientRect();
    await sendMouse({ type: 'move', position: [Math.round(r.right - 5), Math.round(r.top + r.height / 2)] });
    expect(getComputedStyle(button).zIndex, 'CONTROL: it is raised in its group').to.equal('1');
    expect(document.elementFromPoint(r.left + 5, r.top + r.height / 2).id).to.equal('over');
    await sendMouse({ type: 'move', position: [0, 0] });
  });
});

describe('button-group: toggles', () => {
  const GROUP = (attributes) => `<div role="group" aria-label="g" data-vera-button-group ${attributes}><button aria-pressed="false">a</button><button aria-pressed="true">b</button><button>c</button></div>`;
  const pressed = (buttons) => buttons.map((button) => button.getAttribute('aria-pressed'));

  it('flips any number with data-vera-toggles, and nothing without it', () => {
    const plain = place(GROUP(''));
    plain.forEach((button) => button.click());
    expect(pressed(plain)).to.deep.equal(['false', 'true', null]);
    const on = place(GROUP('data-vera-toggles'));
    const heard = [];
    box.addEventListener('buttongrouptoggle', (event) => heard.push([event.target.textContent, event.detail.on]));
    on.forEach((button) => button.click());
    expect(pressed(on)).to.deep.equal(['true', 'false', null]);
    expect(heard).to.deep.equal([['a', true], ['b', false]]);
  });

  it('a press inside a shadow root in the button is a press on the button', () => {
    const [a] = place(GROUP('data-vera-toggles'));
    const inner = a.appendChild(document.createElement('span')).attachShadow({ mode: 'open' }).appendChild(document.createElement('b'));
    inner.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }));
    expect(pressed([a])).to.deep.equal(['true']);
  });

  it('a canceled click, a canceled event and an aria-disabled button stay as they are', () => {
    const [a, b] = place(GROUP('data-vera-toggles'));
    const no = (event) => event.preventDefault();
    a.addEventListener('click', no);
    a.click();
    a.removeEventListener('click', no);
    a.addEventListener('beforebuttongrouptoggle', no);
    a.click();
    b.setAttribute('aria-disabled', 'true');
    b.click();
    expect(pressed([a, b])).to.deep.equal(['false', 'true']);
    a.removeEventListener('beforebuttongrouptoggle', no);
    a.click();
    expect(pressed([a]), 'CONTROL').to.deep.equal(['true']);
  });

  it('leaves a toolbar inside the group to the toolbar, and flips once in open and closed shadow roots', () => {
    const [inner] = place('<div role="group" aria-label="g" data-vera-button-group data-vera-toggles><div role="toolbar"><button aria-pressed="false">x</button></div></div>');
    inner.click();
    expect(pressed([inner])).to.deep.equal(['false']);
    for (const mode of ['open', 'closed']) {
      const root = box.appendChild(document.createElement('div')).attachShadow({ mode });
      root.innerHTML = GROUP('data-vera-toggles');
      adopt(root);
      adopt(root);
      const button = root.querySelector('button');
      button.click();
      expect(button.getAttribute('aria-pressed'), mode).to.equal('true');
    }
  });
});

it('button-group: a group the page hides stays hidden (CONTROL: it shows first)', () => {
  const holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = '<div data-vera-button-group role="group" aria-label="G"><button type="button">A</button></div>';
  const group = holder.firstElementChild;
  const shown = getComputedStyle(group).display;
  group.hidden = true;
  const after = getComputedStyle(group).display;
  holder.remove();
  expect([shown, after]).to.deep.equal(['inline-flex', 'none']);
});

it('button-group: a hidden first or last button leaves the ends to the next one (CONTROL: shown, it has them)', () => {
  for (const direction of ['', 'data-vera-orientation="vertical"'])
    for (const around of [['', ''], ['<span>', '</span>']]) {
      const buttons = place(`<div data-vera-button-group ${direction} role="group" aria-label="G">${['a', 'b', 'c', 'd'].map((each) => `${around[0]}<button class="round">${each}</button>${around[1]}`).join('')}</div>`);
      const start = corners(buttons[0]);
      const end = corners(buttons[3]);
      const what = `${direction} ${around[0]}`;
      expect([corners(buttons[1]), corners(buttons[2])], `${what}: CONTROL`).to.deep.equal([[false, false, false, false], [false, false, false, false]]);
      for (const i of [0, 3]) (around[0] === '' ? buttons[i] : buttons[i].parentElement).hidden = true;
      expect([corners(buttons[1]), corners(buttons[2])], what).to.deep.equal([start, end]);
      const at = getComputedStyle(buttons[1]);
      expect([at.marginLeft, at.marginTop], `${what}: nor pulled out`).to.deep.equal(['0px', '0px']);
    }
});
