/**
 * **The plain dialog's scripts, both builds, where there is no modal to show**: imported on a server and in jsdom, whose `<dialog>` has no `showModal`, they do nothing
 * and say nothing. What they do is the engines': `tests/browser/dialog-plain.test.js` and `dialog-plain-ask.test.js`. And what development says at an opening, from the source.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import { ROOT } from '../scripts/packages.mjs';
import { load } from './dist.mjs';

const said = [];
console.warn = (...args) => said.push(String(args[0]));

test('on a server and in jsdom the import and adopt do nothing', async () => {
  for (const entry of ['plain', 'plain-ask']) {
    const { adopt } = await load(`vera-components/dialog/${entry}`);
    const { document } = new JSDOM('<dialog data-vera-dialog data-vera-open><h2>Edit</h2></dialog>').window;
    adopt(document);
    assert.deepEqual(document.querySelector('dialog').getAttributeNames(), ['data-vera-dialog', 'data-vera-open'], entry);
  }
  assert.deepEqual(said, []);
});

test('development says at an opening what is wrong with the dialog (CONTROL: a good one gets nothing)', async () => {
  const { outputFiles } = buildSync({ absWorkingDir: ROOT, entryPoints: ['packages/components/dialog/src/dialog/checks.ts'], bundle: true, write: false, format: 'esm', define: { __DEV__: 'true' }, logLevel: 'silent' });
  const { check, plainMarkup } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  const { document } = new JSDOM('').window;
  const codes = (markup) => {
    said.length = 0;
    document.body.innerHTML = markup;
    const dialog = document.querySelector('dialog');
    /** jsdom does not know `:modal`. */
    dialog.matches = (selector) => selector.endsWith(':modal') && dialog.getAttribute('data-vera-dismiss') === 'ask';
    check(dialog);
    return said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line);
  };
  assert.deepEqual(codes('<dialog data-vera-dialog aria-label="A"><button>x</button></dialog>'), [], 'CONTROL');
  assert.deepEqual(codes('<dialog data-vera-dialog><button>x</button></dialog>'), ['dialog-no-label']);
  assert.deepEqual(codes('<dialog data-vera-dialog aria-label="A" role="alertdialog"><button>x</button></dialog>'), ['dialog-alert-no-autofocus', 'dialog-alert-no-description']);
  assert.deepEqual(codes('<dialog data-vera-dialog aria-label="A" closedby="none"></dialog>'), ['dialog-stays-no-button']);
  assert.deepEqual(codes('<dialog data-vera-dialog aria-label="A"><div data-vera-part="handle"></div></dialog>'), ['dialog-handle-no-button']);
  assert.deepEqual(codes('<dialog data-vera-dialog aria-label="A" data-vera-dismiss="ask"><button>x</button></dialog>'), ['dialog-plain-no-ask']);

  document.body.innerHTML = '<vera-dialog placement="end" dismiss="none" nonmodal><dialog id="a"></dialog></vera-dialog>';
  assert.deepEqual(plainMarkup(document.body.firstElementChild, document.querySelector('dialog')), [
    '<dialog id="a" data-vera-dialog closedby="none" data-vera-placement="end" data-vera-nonmodal>',
    'commandfor="a" command="--vera-toggle"',
  ]);
});
