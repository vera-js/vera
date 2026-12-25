/**
 * **An element whose children come after it is in the page**, as a parser or a framework brings them: the components whose work jsdom does not
 * show, each by one use that has to work. Every use is asked first of the element drawn whole, the control. The others are compared in jsdom, and
 * `<vera-select>` has `select-late-options.test.js`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/code-editor';
import '@vera-components/combobox';
import '@vera-components/command-palette';
import '@vera-components/lightbox';
import '@vera-components/markdown-editor';
import '@vera-components/mention-input';
import '@vera-components/toc';
import '@vera-components/tour';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer]);

let box;
beforeEach(() => (box = document.body.appendChild(document.createElement('div'))));
afterEach(() => {
  for (const dialog of box.querySelectorAll('dialog[open]')) dialog.close();
  box.remove();
});

const WAYS = {
  whole: (host, nodes) => {
    host.append(...nodes);
    box.append(host);
  },
  'in the same task': (host, nodes) => {
    box.append(host);
    host.append(...nodes);
  },
  'some frames later': async (host, nodes) => {
    box.append(host);
    await frames(3);
    host.append(...nodes);
  },
  'one at a time': async (host, nodes) => {
    box.append(host);
    for (const node of nodes) {
      await frames(2);
      host.append(node);
    }
  },
};
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="50"/>')}`;
const part = (host, name) => host.querySelector(`[data-vera-part="${name}"]`);
const typed = async (field, text) => {
  field.focus();
  await sendKeys({ type: text });
};
/** The live editor stands in for the textarea, and what is typed in it is the textarea's. */
const editor = async (host) => {
  await until(() => part(host, 'editor')?.querySelector('[contenteditable="true"]'), 'the live editor', 8000);
  const live = part(host, 'editor').querySelector('[contenteditable="true"]');
  live.focus();
  /** Firefox loses a key typed before the editor has heard of its focus. */
  await until(() => live.closest('.cm-editor').classList.contains('cm-focused'), 'the editor knows of its focus', 3000);
  await sendKeys({ type: 'abc' });
  await until(() => host.querySelector('textarea').value === 'abc', () => `the text is the textarea’s: ${host.querySelector('textarea').value}`, 3000);
};
/** The markup inside the element, what stands beside it, and the use. */
const USES = {
  'code-editor': ['<textarea aria-label="Code" rows="4"></textarea>', '', editor],
  'markdown-editor': ['<div role="toolbar" aria-label="Formatting"><button type="button" data-format="bold" aria-pressed="false">Bold</button></div><textarea aria-label="Text" rows="4"></textarea>', '', async (host) => {
    await editor(host);
    await sendKeys({ press: `${MOD}+a` });
    host.querySelector('[data-format="bold"]').click();
    await until(() => host.querySelector('[data-format="bold"]').getAttribute('aria-pressed') === 'true', 'the button says bold is on', 3000);
    expect(host.querySelector('textarea').value).to.equal('**abc**');
  }],
  combobox: ['<label>City <input name="city" list="late-cities"></label><datalist id="late-cities"><option>Oslo</option><option>Porto</option></datalist>', '', async (host) => {
    await typed(host.querySelector('input'), 'po');
    await until(() => part(host, 'list')?.matches(':popover-open'), 'the list is open', 3000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    await until(() => host.querySelector('input').value === 'Porto', 'the row is taken', 3000);
  }],
  'command-palette': ['<dialog aria-label="Commands"><input type="search" placeholder="Type a command"><ul><li><button type="button" value="new">New file</button></li><li><button type="button" value="old">Old one</button></li></ul></dialog>', '', async (host) => {
    const taken = [];
    host.addEventListener('beforecommand', (event) => taken.push(event.detail.value));
    host.querySelector('dialog').showModal();
    await typed(host.querySelector('input'), 'old');
    await until(() => host.querySelector('[value="new"]').getClientRects().length === 0, 'the other is out of the list', 3000);
    await sendKeys({ press: 'Enter' });
    await until(() => taken.length > 0, 'the command is said', 3000);
    expect(taken).to.deep.equal(['old']);
  }],
  lightbox: [`<a href="${PICTURE}"><img alt="One" width="40" height="25" src="${PICTURE}"></a><a href="${PICTURE}#2"><img alt="Two" width="40" height="25" src="${PICTURE}"></a>`, '', async (host) => {
    host.querySelectorAll(':scope > a')[1].click();
    await until(() => part(host, 'viewer')?.matches(':modal'), 'the viewer is open', 4000);
    expect(part(host, 'count').textContent).to.equal('2 of 2');
  }],
  'mention-input': ['<label>Comment <textarea></textarea></label><datalist><option value="ann">Ann Lee</option><option value="bo">Bo Díaz</option></datalist>', '', async (host) => {
    await typed(host.querySelector('textarea'), '@an');
    await until(() => part(host, 'list')?.matches(':popover-open'), 'the list is open', 3000);
    await sendKeys({ press: 'Enter' });
    await until(() => /^@ann\s?$/.test(host.querySelector('textarea').value), () => `the name is taken: ${host.querySelector('textarea').value}`, 3000);
  }],
  toc: ['<nav aria-label="On this page"><ol><li><a href="#late-one">One</a></li><li><a href="#late-two">Two</a></li></ol></nav>',
    '<div class="view" style="block-size:200px;overflow:auto;position:relative"><section style="block-size:300px"><h2 id="late-one" style="margin:0">One</h2></section><section style="block-size:600px"><h2 id="late-two" style="margin:0">Two</h2></section></div>',
    async (host) => {
      const current = () => [...host.querySelectorAll('[aria-current="true"]')].map((link) => link.textContent).join();
      await until(() => current() === 'One', 'the first is current', 3000);
      box.querySelector('.view').scrollTop = 300;
      await until(() => current() === 'Two', 'the second is, once scrolled to', 3000);
    }],
  tour: ['<ol><li><h3>Data</h3><p>As a file.</p><a data-vera-part="target" href="#late-export">to</a></li><li><h3>End</h3></li></ol><button type="button" data-vera-part="start" hidden>Go</button>', '<button id="late-export">Export</button>', async (host) => {
    await until(() => !part(host, 'start').hidden, 'the start button is shown', 4000);
    part(host, 'start').click();
    await until(() => part(host, 'panel')?.matches(':popover-open'), 'the first step is open', 3000);
    expect(part(host, 'panel').querySelector('h3').textContent).to.equal('Data');
  }],
};

for (const [name, [markup, beside, use]] of Object.entries(USES))
  for (const [way, bring] of Object.entries(WAYS))
    it(`${name}, its children ${way === 'whole' ? 'drawn with it (CONTROL)' : way}`, async function () {
      this.timeout(20000);
      box.innerHTML = beside;
      const holder = document.createElement('template');
      holder.innerHTML = markup;
      const host = document.createElement(`vera-${name}`);
      await bring(host, [...holder.content.childNodes]);
      await frames(2);
      try {
        await use(host);
      } catch (error) {
        throw new Error(`${ON}, ${name}, ${way}: ${error.message}`, { cause: error });
      }
    });
