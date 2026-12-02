/** **@vera-components/button-group in the engines**: which buttons attach, what stays on top of what, and the opt-in toggles. */
import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import { adopt } from '../../packages/components/button-group/dist/development/vera-button-group.js';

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
  look.textContent = ':where(.round){border:1px solid;border-radius:8px}';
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

  it('turns with the direction and with vertical', () => {
    const group = (attributes) => `<div role="group" aria-label="g" data-vera-button-group ${attributes}><button class="round">a</button><button class="round">b</button></div>`;
    expect(corners(place(group('dir="rtl"'))[0])).to.deep.equal([false, true, true, false]);
    expect(corners(place(group('data-orientation="vertical"'))[0])).to.deep.equal([true, true, false, false]);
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

  it('flips any number with data-toggles, and nothing without it', () => {
    const plain = place(GROUP(''));
    plain.forEach((button) => button.click());
    expect(pressed(plain)).to.deep.equal(['false', 'true', null]);
    const on = place(GROUP('data-toggles'));
    const heard = [];
    box.addEventListener('buttongrouptoggle', (event) => heard.push([event.target.textContent, event.detail.on]));
    on.forEach((button) => button.click());
    expect(pressed(on)).to.deep.equal(['true', 'false', null]);
    expect(heard).to.deep.equal([['a', true], ['b', false]]);
  });

  it('a canceled click, a canceled event and an aria-disabled button stay as they are', () => {
    const [a, b] = place(GROUP('data-toggles'));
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
    const [inner] = place('<div role="group" aria-label="g" data-vera-button-group data-toggles><div role="toolbar"><button aria-pressed="false">x</button></div></div>');
    inner.click();
    expect(pressed([inner])).to.deep.equal(['false']);
    for (const mode of ['open', 'closed']) {
      const root = box.appendChild(document.createElement('div')).attachShadow({ mode });
      root.innerHTML = GROUP('data-toggles');
      adopt(root);
      adopt(root);
      const button = root.querySelector('button');
      button.click();
      expect(button.getAttribute('aria-pressed'), mode).to.equal('true');
    }
  });
});
