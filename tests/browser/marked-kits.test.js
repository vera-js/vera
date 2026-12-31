/**
 * **The tags of the components whose behavior is keyed on a mark** (`@vera-components/popover/kit` and seven more) look as the marked elements do, and do what
 * they do: the kit file has the look, `./behavior` the rest, and the tag's setup writes the mark. Two frames, one with the package's own import and one with the
 * kit file, since a page with both would give a tag's mark the package's look as well. CONTROLS: a rule planted on each tag is seen, and nothing is marked before.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { ON } from './engine.js';
import { until } from './until.js';

const D = (name, file) => `/packages/${name}/dist/development/${file}.js`;
const WIRED = `import { wire } from '${D('core', 'vera')}'; import { styles } from '${D('styles', 'vera-styles')}'; wire([styles]);`;
let frames = [];
const pageOf = async (module) => {
  const frame = document.createElement('iframe');
  frame.width = '900';
  frame.height = '600';
  frame.style.cssText = 'position: fixed; inset: 0 auto auto 0; border: 0';
  frame.srcdoc = `<!doctype html><meta name="color-scheme" content="light dark"><style>*,::before,::after{transition:none!important;animation:none!important}body{margin:40px}</style><div id="stage"></div><script type="module">${WIRED} await import('${module}'); window.kitReady = true;</script>`;
  document.body.append(frame);
  frames.push(frame);
  await until(() => frame.contentWindow.kitReady === true, `${ON}: ${module} to load`, 20000);
  return { win: frame.contentWindow, doc: frame.contentDocument, stage: frame.contentDocument.querySelector('#stage'), show: () => (frame.style.zIndex = '2') };
};
afterEach(() => {
  for (const frame of frames) frame.remove();
  frames = [];
});
const marked = (name) => pageOf(D(`components/${name}`, `vera-${name}`));
const kit = (name) => pageOf(`/packages/components/${name}/kit/vera-${name}.js`);

const IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='40'%3E%3C/svg%3E";
const BUTTONS = '<button type="button">a</button><button type="button" aria-pressed="true">b</button><button type="button" hidden>c</button><button type="button">d</button>';
/** `[marked, tag]`: the mark on the element, or on the child of the tag that goes around it. */
const STATES = {
  'button-group': ['', 'orientation="vertical"'].map((said) => [`<div role="group" data-vera-button-group ${said.replace(/^(?=.)/, 'data-vera-')}>${BUTTONS}</div>`, `<vera-button-group role="group" ${said}>${BUTTONS}</vera-button-group>`]),
  'copy-button': ['', 'data-copied="true"', 'data-copied="false"'].map((how) => [`<button type="button" data-vera-copy-button ${how}><b>a</b></button>`, `<vera-copy-button text="x"><button type="button" ${how}><b>a</b></button></vera-copy-button>`]),
  'error-summary': ['', 'hidden'].map((how) => [`<div data-vera-error-summary ${how}><h2>a</h2><ul><li><a href="#b">b</a></li></ul></div>`, `<vera-error-summary ${how}><h2>a</h2><ul><li><a href="#b">b</a></li></ul></vera-error-summary>`]),
  'hover-card': ['', 'placement="inline-end"'].map((said) => [`<div id="c" popover="manual" data-vera-hover-card ${said.replace(/^(?=.)/, 'data-vera-')}>a</div>`, `<vera-hover-card id="c" popover="manual" ${said}>a</vera-hover-card>`]),
  image: [IMG, 'data:image/png;base64,broken'].map((src) => ['span data-vera-image', 'vera-image'].map((tag) => `<${tag}><img alt="" width="60" height="40" src="${src}"><span data-vera-part="fallback" hidden>x</span></${tag.split(' ')[0]}>`)),
  popover: ['', 'placement="block-start"'].map((said) => [`<div id="p" popover data-vera-popover ${said.replace(/^(?=.)/, 'data-vera-')}>a</div>`, `<vera-popover id="p" popover ${said}>a</vera-popover>`]),
  resizer: ['aria-orientation="vertical"', '', 'aria-orientation="vertical" aria-disabled="true"', 'hidden'].map((said) => ['div data-vera-resizer', 'vera-resizer'].map((tag) => `<div style="display:flex;block-size:60px"><aside style="inline-size:200px">a</aside><${tag} role="separator" tabindex="0" ${said} aria-valuenow="200" aria-label="w"></${tag.split(' ')[0]}></div>`)),
  tooltip: ['', 'placement="block-end"'].map((said) => [`<span id="t" popover="manual" data-vera-tooltip ${said.replace(/^(?=.)/, 'data-vera-')}>a</span>`, `<vera-tooltip id="t" popover="manual" ${said}>a</vera-tooltip>`]),
};
/** The browser's own for the element a tag stands in place of; a tag that goes around has no box. */
const OWN = /^unicode-bidi/;
const read = ({ win, stage }, name, goesAround) => {
  const out = [];
  for (const node of stage.querySelectorAll('*')) {
    if (goesAround && node.localName === `vera-${name}`) continue;
    for (const part of [null, '::before', '::after']) {
      const style = win.getComputedStyle(node, part);
      for (const property of style) if (!property.startsWith('--') && !OWN.test(property)) out.push(`${part ?? ''} ${property}: ${style.getPropertyValue(property)}`);
    }
  }
  return out;
};
const differ = (one, other) => (one.length === other.length ? one.flatMap((line, i) => (line === other[i] ? [] : [`${line}, and the tag's ${other[i]}`])).slice(0, 5) : [`${one.length} values, and ${other.length}`]);

for (const [name, states] of Object.entries(STATES))
  it(`<vera-${name}>: ${states.length} states as marked, a popover open, and a planted rule is seen`, async function () {
    this.timeout(40000);
    const [one, other] = await Promise.all([marked(name), kit(name)]);
    const goesAround = name === 'copy-button';
    const both = () => [read(one, name, goesAround), read(other, name, goesAround)];
    for (const [mark, tag] of states) {
      one.stage.innerHTML = mark;
      other.stage.innerHTML = tag;
      for (const { stage } of [one, other]) stage.querySelector('[popover]')?.showPopover();
      await until(() => differ(...both()).length === 0, () => `${ON}: ${tag}\n${differ(...both()).join('\n')}`, 4000);
      expect(both()[0].length, 'values read').to.be.above(600);
    }
    const plant = other.doc.head.appendChild(other.doc.createElement('style'));
    plant.textContent = `vera-${name}, vera-${name} * { letter-spacing: 3px !important }`;
    expect(differ(...both()), 'the planted rule').to.not.deep.equal([]);
  });

describe('what the tags do', () => {
  it('button-group: a press flips a button once `toggles` is said, and the mark goes with the tag', async () => {
    const { stage } = await kit('button-group');
    stage.innerHTML = `<vera-button-group role="group">${BUTTONS}</vera-button-group>`;
    const tag = stage.firstElementChild;
    const button = tag.querySelector('[aria-pressed]');
    button.click();
    expect(button.getAttribute('aria-pressed'), 'CONTROL: not said').to.equal('true');
    tag.setAttribute('toggles', '');
    await until(() => tag.hasAttribute('data-vera-toggles'), `${ON}: what it says to be written`, 2000);
    button.click();
    expect(button.getAttribute('aria-pressed')).to.equal('false');
    tag.remove();
    await until(() => !tag.hasAttribute('data-vera-button-group') && !tag.hasAttribute('data-vera-toggles'), `${ON}: the marks to go`, 2000);
  });

  it("copy-button: a press copies the tag's text, a new one too, and a button that leaves is the page's again", async () => {
    const { stage } = await kit('copy-button');
    const heard = [];
    stage.addEventListener('copying', (event) => {
      heard.push(event.detail.text);
      event.preventDefault();
    });
    stage.innerHTML = '<vera-copy-button text="one"><button type="button">a</button></vera-copy-button>';
    const [tag, button] = [stage.firstElementChild, stage.querySelector('button')];
    button.click();
    tag.setAttribute('text', 'two');
    await until(() => button.getAttribute('data-vera-copy') === 'two', `${ON}: the new text`, 2000);
    button.click();
    expect(heard).to.deep.equal(['one', 'two']);
    stage.append(button);
    await until(() => button.getAttributeNames().join() === 'type', () => `${ON}: ${button.getAttributeNames()}`, 2000);
  });

  it("error-summary: a refused form is listed, inside it and by `for`", async () => {
    const { stage } = await kit('error-summary');
    for (const outside of [false, true]) {
      const box = `<vera-error-summary hidden ${outside ? 'for="f"' : ''} aria-label="x"><ul></ul></vera-error-summary>`;
      stage.innerHTML = `${outside ? box : ''}<form id="f">${outside ? '' : box}<label>Name <input name="n" required></label><button>Send</button></form>`;
      const tag = stage.querySelector('vera-error-summary');
      expect(tag.hidden, 'CONTROL').to.equal(true);
      stage.querySelector('form button').click();
      await until(() => !tag.hidden && tag.querySelectorAll('li a').length === 1, () => `${ON}: ${tag.outerHTML}`, 2000);
    }
  });

  it('image: how it went is written, and the fallback shows', async () => {
    const { stage } = await kit('image');
    for (const [, tag] of STATES.image) stage.insertAdjacentHTML('beforeend', tag);
    const read = () => [...stage.children].map((tag) => [tag.getAttribute('data-vera-image'), tag.querySelector('[data-vera-part]').hidden]);
    await until(() => JSON.stringify(read()) === '[["loaded",true],["failed",false]]', () => `${ON}: ${JSON.stringify(read())}`, 4000);
  });

  it('popover: a press on its button opens it beside the button', async () => {
    const { stage, show } = await kit('popover');
    show();
    stage.innerHTML = '<button type="button" popovertarget="p" style="margin: 120px 0 0 200px">a</button><vera-popover id="p" popover aria-label="x">b</vera-popover>';
    const [button, tag] = stage.children;
    const at = button.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(at.left + at.width / 2), Math.round(at.top + at.height / 2)] });
    await until(() => tag.matches(':popover-open'), `${ON}: it to open`, 2000);
    if (stage.ownerDocument.defaultView.CSS.supports('position-area: block-end')) {
      const box = tag.getBoundingClientRect();
      expect([Math.round(box.top - at.bottom), Math.round(box.left - at.left)], `${ON}: 4 px below, from its start`).to.deep.equal([4, 4]);
    }
  });

  it('resizer: an arrow moves the bar, by the step that the tag says', async () => {
    const { stage, win, show } = await kit('resizer');
    show();
    stage.innerHTML = '<div style="display:flex;inline-size:700px;block-size:60px"><aside style="inline-size:200px;flex:none">a</aside><vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="200" aria-label="w" step-sizes="30 60"></vera-resizer><main>b</main></div>';
    const [aside, tag] = stage.firstElementChild.children;
    win.focus();
    tag.focus();
    await sendKeys({ press: 'ArrowRight' });
    await until(() => aside.getBoundingClientRect().width === 230, () => `${ON}: ${aside.getBoundingClientRect().width}`, 2000);
  });

  for (const [name, link, tag] of [
    ['tooltip', '<button type="button" aria-describedby="t">a</button>', '<vera-tooltip id="t" popover="manual" delay="0">b</vera-tooltip>'],
    ['hover-card', '<a href="#a" data-vera-hover-card="t">a</a>', '<vera-hover-card id="t" popover="manual" delay="0">b</vera-hover-card>'],
  ])
    it(`${name}: it opens under the pointer, and goes when the pointer leaves`, async () => {
      const { stage, show } = await kit(name);
      show();
      await sendMouse({ type: 'move', position: [5, 5] });
      stage.innerHTML = `<div style="padding: 120px 200px">${link}</div>${tag}`;
      const [on, layer] = [stage.querySelector('button, a'), stage.lastElementChild];
      const at = on.getBoundingClientRect();
      await sendMouse({ type: 'move', position: [Math.round(at.left + at.width / 2), Math.round(at.top + at.height / 2)] });
      await until(() => layer.matches(':popover-open'), `${ON}: it to open`, 4000);
      await sendMouse({ type: 'move', position: [5, 5] });
      await until(() => !layer.matches(':popover-open'), `${ON}: it to go`, 4000);
    });
});
