/**
 * **A `./kit` file does what its tag does, where the two register in another way** (`component-kits.test.js` compares their look). The tag's `register.ts`
 * may do more than hand `define` the options and the setup: `<vera-input>` puts `value` on its class, `<vera-alert>` knows which alerts came with the page.
 * The kit file's class is built by `define` alone, so its `./behavior` has to do the same. Each row reads the tag, then the file, on a page of its own.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';
import { until } from './until.js';

const FILES = (name) => ({ tag: `/packages/components/${name}/dist/development/vera-${name}.js`, 'kit file': `/packages/components/${name}/kit/vera-${name}.js` });
const WIRED = `import { wire } from '/packages/core/dist/development/vera.js'; import { renderer } from '/packages/renderer/dist/development/vera-renderer.js';
import { styles } from '/packages/styles/dist/development/vera-styles.js'; wire([renderer, styles]);`;

const frames = [];
/** A page with `body` in its HTML and the module, if there is one, loaded after it. */
const pageOf = async (body, path) => {
  const frame = document.createElement('iframe');
  frame.width = '900';
  frame.height = '700';
  /** In view: Firefox and WebKit give no animation frames to a page below the fold. */
  frame.style.cssText = 'position: fixed; inset: 0 auto auto 0; border: 0';
  const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
  frame.srcdoc = `<!doctype html><body>${body}<script type="module">${WIRED}\n${path === undefined ? '' : `await import('${path}');`}\nglobalThis.ready = true;</script>`;
  document.body.append(frame);
  frames.push(frame);
  await loaded;
  await until(() => frame.contentWindow.ready === true, `${ON}: ${path} loads`, 4000);
  return { win: frame.contentWindow, doc: frame.contentDocument };
};
/** Two frames of its page: the first draw and its effects are done. */
const drawn = (win) => new Promise((done) => win.requestAnimationFrame(() => win.requestAnimationFrame(done)));

after(() => {
  for (const frame of frames) frame.remove();
});

for (const [which, path] of Object.entries(FILES('input')))
  describe(`<vera-input> by its ${which}: value`, () => {
    const put = async ({ win, doc }, host, at = doc.body) => {
      at.append(host);
      await drawn(win);
      return host.querySelector('input');
    };

    it('one in the HTML: the default is its value, a write shows in the field, null is no text', async () => {
      const { win, doc } = await pageOf('<form><vera-input name="who" value="Ada"></vera-input></form>', path);
      const host = doc.querySelector('vera-input');
      await until(() => host.querySelector('input') !== null, 'the field is drawn', 4000);
      const field = host.querySelector('input');
      expect([host.value, field.value], ON).to.deep.equal(['Ada', 'Ada']);
      field.value = 'typed';
      expect(host.value).to.equal('typed');
      host.value = 'script';
      expect([field.value, new win.FormData(doc.forms[0]).get('who')]).to.deep.equal(['script', 'script']);
      doc.forms[0].reset();
      expect([host.value, field.value]).to.deep.equal(['Ada', 'Ada']);
      host.value = null;
      expect([host.value, field.value]).to.deep.equal(['', '']);
      expect(Object.hasOwn(host, 'value'), 'nothing is left on the element itself').to.equal(false);
    });

    it('one made by a script: written before it is on the page, with and without the attribute, the first and the next', async () => {
      const page = await pageOf('', path);
      for (const [attribute, written, text, reset] of [[null, 'x', 'x', 'x'], ['a', null, 'a', 'a'], ['a', 'x', 'x', 'x'], [null, null, '', '']]) {
        const host = page.doc.createElement('vera-input');
        if (attribute !== null) host.setAttribute('value', attribute);
        if (written !== null) host.value = written;
        const field = await put(page, host);
        expect([host.value, field.value, field.defaultValue], `${ON}: attribute ${attribute}, written ${written}`).to.deep.equal([text, text, reset]);
        host.value = 'later';
        expect(field.value).to.equal('later');
      }
    });

    it('written before the script came', async () => {
      const { doc } = await pageOf('<vera-input value="a"></vera-input><script>document.querySelector("vera-input").value = "early"</script>', path);
      const host = doc.querySelector('vera-input');
      await until(() => host.querySelector('input')?.value === 'early', 'the early text is in the field', 4000);
      expect(host.value).to.equal('early');
    });

    it("a field of the page's own, and a class over it with a value of its own", async () => {
      const page = await pageOf('<vera-input><input value="own"></vera-input>', path);
      const { win, doc } = page;
      const own = doc.querySelector('vera-input');
      await drawn(win);
      expect(own.value).to.equal('own');
      own.value = 'new';
      expect(own.querySelector('input').value).to.equal('new');
      win.eval(`customElements.define('my-input', class extends customElements.get('vera-input') {
        get value() { return 'mine:' + super.value; }
        set value(text) { super.value = text; }
      }); customElements.define('plain-input', class extends customElements.get('vera-input') {});`);
      for (const [tag, told] of [['my-input', 'mine:x'], ['plain-input', 'x']]) {
        const host = doc.createElement(tag);
        const field = await put(page, host);
        host.value = 'x';
        expect([host.value, field.value], `${ON}: <${tag}>`).to.deep.equal([told, 'x']);
      }
    });
  });

for (const [which, path] of Object.entries(FILES('alert')))
  describe(`<vera-alert> by its ${which}: what is said`, () => {
    const said = (doc) => [...doc.querySelectorAll('[data-vera-announce]')].map((region) => region.textContent).join(' ');
    it('one that came with the page is not said, one added later is', async () => {
      const { win, doc } = await pageOf('<vera-alert variant="danger"><h3>Served</h3></vera-alert>', path);
      const late = doc.createElement('vera-alert');
      late.innerHTML = '<h3>Added</h3>';
      doc.body.append(late);
      /** What is said after it is in the region after it, so the served one would be there by now. */
      await until(() => said(doc).includes('Added'), `${ON}: the added alert is said`, 4000);
      await drawn(win);
      expect(said(doc)).to.not.include('Served');
    });
    it('a served one that asks for it is said', async () => {
      const { doc } = await pageOf('<vera-alert announce="polite"><h3>Served</h3></vera-alert>', path);
      await until(() => said(doc).includes('Served'), `${ON}: it is said`, 4000);
    });
  });

/** The checkbox's room is said by a sheet the behavior brings, over which the kit file's own rules win. */
for (const [which, path] of Object.entries(FILES('tree')))
  it(`<vera-tree selection="checkbox"> by its ${which}: a rename keeps the text where it was`, async () => {
    const { win, doc } = await pageOf('<vera-tree selection="checkbox" aria-label="Files"><ul><li><span>Name</span></li></ul></vera-tree>', path);
    const item = () => doc.querySelector('[role="treeitem"][aria-checked]');
    await until(() => item() !== null, `${ON}: the tree is up`, 4000);
    const range = doc.createRange();
    range.selectNodeContents(item().firstElementChild);
    const { left } = range.getBoundingClientRect();
    expect(left, 'CONTROL: behind the chevron and the box').to.be.above(item().getBoundingClientRect().left + 40);
    expect(doc.querySelector('vera-tree').rename(item())).to.equal(true);
    const field = item().querySelector('input');
    const { borderLeftWidth, paddingLeft } = win.getComputedStyle(field);
    expect(field.getBoundingClientRect().left + parseFloat(borderLeftWidth) + parseFloat(paddingLeft), ON).to.be.closeTo(left, 1.5);
  });

/** A submenu's submenu: by the kit file of 0.2.4 Chromium 159 hung as the first of them opened. */
for (const [which, path] of Object.entries(FILES('menu')))
  for (const dir of ['ltr', 'rtl'])
    describe(`<vera-menu> by its ${which}, ${dir}`, () => {
      it('three menus, one in the other, open, and each opener has its arrow', async () => {
        const sub = (value, inside) => `<vera-menu><button slot="trigger" value="${value}">${value}</button><div slot="menu"><button value="${value}-1">One</button>${inside}</div></vera-menu>`;
        const { win, doc } = await pageOf(`<div dir="${dir}" style="padding:40px 300px">${sub('file', sub('share', sub('export', '')))}</div>`, path);
        const opener = (value) => doc.querySelector(`[value="${value}"]`);
        const menu = (value) => opener(value).parentElement.querySelector('[role="menu"]');
        for (const value of ['file', 'share', 'export']) {
          await until(() => menu(value) !== null, `${ON}: ${value} has its menu`, 4000);
          opener(value).click();
          await until(() => menu(value).matches(':popover-open'), `${ON}: ${value} opens`, 4000);
          await drawn(win);
        }
        const arrow = (value) => win.getComputedStyle(opener(value), '::after');
        expect(['file', 'share', 'export'].map((value) => arrow(value).content), ON).to.deep.equal(['none', '""', '""']);
        expect(arrow('share').rotate).to.equal(dir === 'rtl' ? '225deg' : '45deg');
      });
    });

/**
 * Before the script, or with none: the tag is not defined, the kit file's sheet is in the page as a server writes it, and the mark is in the HTML, as a server or the page's author
 * writes it (each README says which). The page's own element has to look as it does live, and the script, when it comes, leaves that look alone. CONTROLS: with no sheet it looks another
 * way, and so it does with the sheet and no mark; the page's script did not define the tag.
 */
const BEFORE = {
  avatar: ['img', 'data-vera-avatar', (marks) => `<vera-avatar scale="lg"><img ${marks} alt="A" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2740%27 height=%2740%27/%3E"></vera-avatar>`],
  button: ['button', 'data-vera-button="sm" data-vera-variant="brand" data-vera-appearance="filled" data-vera-shape="circle"', (marks) => `<vera-button variant="brand" appearance="filled" scale="sm" shape="circle"><button type="button" ${marks}>A</button></vera-button>`],
  checkbox: ['input', 'data-vera-checkbox', (marks) => `<vera-checkbox shape="circle"><label><input type="checkbox" checked ${marks}> A</label></vera-checkbox>`],
  'inline-edit': ['input', 'data-vera-inline-edit', (marks) => `<vera-inline-edit><input aria-label="A" value="Text" ${marks}></vera-inline-edit>`],
  switch: ['input', 'data-vera-switch role="switch"', (marks) => `<vera-switch><label><input type="checkbox" checked ${marks}> A</label></vera-switch>`],
};
/** The text each sheet was made from: a browser writes some rules back in other words (a `background` with a `background-clip` after it). */
const KEPT = '<script>globalThis.texts = []; const own = CSSStyleSheet.prototype.replaceSync; CSSStyleSheet.prototype.replaceSync = function (text) { texts.push(text); return own.call(this, text); };</scr' + 'ipt>';
for (const [name, [on, marks, html]] of Object.entries(BEFORE))
  it(`<vera-${name}> by its kit file, marked in the HTML, looks as it does live before its script comes, and after`, async () => {
    const path = FILES(name)['kit file'];
    const own = ({ doc }) => doc.querySelector(`vera-${name} ${on}`);
    const look = (page) => {
      const style = page.win.getComputedStyle(own(page));
      return Object.fromEntries([...style].map((each) => [each, style.getPropertyValue(each)]));
    };
    const live = await pageOf(KEPT + html(''), path);
    await until(() => own(live).hasAttribute(`data-vera-${name}`), `${ON}: marked`, 4000);
    const css = live.win.texts.join('\n');
    expect(css, 'CONTROL: its sheet').to.include(`data-vera-${name}`);
    const apart = (page) => {
      const [a, b] = [look(live), look(page)];
      return Object.keys(a).filter((each) => a[each] !== b[each]).map((each) => `${each}: ${a[each]}, here ${b[each]}`);
    };
    const same = async (page, when) => {
      /** An image loads, and a transition ends, in its own time. */
      await until(() => apart(page).length === 0, `${ON}: the same look`, 1500).catch(() => undefined);
      expect(apart(page), `${ON}: ${when}`).to.deep.equal([]);
    };
    const dressed = (page) => page.doc.head.append(Object.assign(page.doc.createElement('style'), { textContent: css }));
    const bare = await pageOf(html(''));
    dressed(bare);
    const served = await pageOf(html(marks));
    expect(served.win.customElements.get(`vera-${name}`), 'CONTROL: not defined').to.equal(undefined);
    expect(apart(served), 'CONTROL: with no sheet').to.have.length.above(0);
    dressed(served);
    await same(served, 'before the script');
    expect(apart(bare), 'CONTROL: the sheet and no mark').to.have.length.above(0);
    const after = await pageOf(html(marks), path);
    await until(() => after.win.customElements.get(`vera-${name}`) !== undefined, `${ON}: defined`, 4000);
    await drawn(after.win);
    await same(after, 'after the script');
    expect(own(after).hasAttribute(`data-vera-${name}`), 'the mark stays').to.equal(true);
  });

/**
 * A mark in the HTML is the page's: the element cannot tell a server's from an author's. So one moved out of its tag keeps it, and a switch its role, as the READMEs say. Two are the
 * element's all the same: a button's that says what its tag says, and an image's, whose value is its state. CONTROL: with no mark in the HTML, each comes out as it was written.
 */
const LEFT = {
  avatar: [BEFORE.avatar[1], BEFORE.avatar[2], {}],
  button: [BEFORE.button[1], BEFORE.button[2], {}],
  'button with a bare mark': ['data-vera-button', (marks) => `<vera-button><button type="button" ${marks}>A</button></vera-button>`, { 'data-vera-button': '' }],
  checkbox: [BEFORE.checkbox[1], BEFORE.checkbox[2], { 'data-vera-checkbox': '' }],
  'inline-edit': [BEFORE['inline-edit'][1], BEFORE['inline-edit'][2], { 'data-vera-inline-edit': '' }],
  switch: [BEFORE.switch[1], BEFORE.switch[2], { 'data-vera-switch': '', role: 'switch' }],
};
for (const [title, [marks, html, kept]] of Object.entries(LEFT))
  it(`${title}: moved out of its tag, the page's own element keeps the marks that were in the HTML`, async () => {
    const name = title.split(' ')[0];
    const left = async (written) => {
      const { win, doc } = await pageOf(html(written), FILES(name)['kit file']);
      const node = doc.querySelector(`vera-${name} ${BEFORE[name][0]}`);
      await until(() => node.hasAttribute(`data-vera-${name}`), `${ON}: marked`, 4000);
      await drawn(win);
      doc.body.append(node);
      await drawn(win);
      return Object.fromEntries([...node.attributes].filter((each) => each.name.startsWith('data-vera-') || each.name === 'role').map((each) => [each.name, each.value]));
    };
    expect(await left(''), `${ON}: CONTROL`).to.deep.equal({});
    expect(await left(marks), ON).to.deep.equal(kept);
  });
