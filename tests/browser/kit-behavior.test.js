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
/** A page with `body` in its HTML and the module loaded after it. */
const pageOf = async (body, path) => {
  const frame = document.createElement('iframe');
  frame.width = '900';
  frame.height = '700';
  /** In view: Firefox and WebKit give no animation frames to a page below the fold. */
  frame.style.cssText = 'position: fixed; inset: 0 auto auto 0; border: 0';
  const loaded = new Promise((done) => frame.addEventListener('load', done, { once: true }));
  frame.srcdoc = `<!doctype html><body>${body}<script type="module">${WIRED}\nawait import('${path}');\nglobalThis.ready = true;</script>`;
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
