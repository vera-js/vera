/**
 * **confirm() in the three engines, on a page that has the plain dialog and no tag of ours**: the rows `<vera-dialog>` is held to (`confirm-rows.js`), its buttons'
 * look in a shadow root, and where nothing serves the root.
 */
import { expect } from '@esm-bundle/chai';
import { adopt } from '@vera-components/dialog/plain';
import { confirm } from '@vera-components/dialog/confirm';
import { confirmRows } from './confirm-rows.js';
import { ON } from './engine.js';
import { until } from './until.js';

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/dialog/dist/vera-dialog.css', import.meta.url).href}">`;
document.head.insertAdjacentHTML('beforeend', LINK);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

confirmRows('dialog');

it('in a shadow root that is adopted it asks and is answered; in one that is not it rejects, and nothing is left there', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = LINK;
  try {
    const refused = await confirm({ title: 'Publish?', parent: root }).catch((error) => error.message);
    expect(refused, ON).to.include('dialog-confirm-no-element');
    expect(root.querySelector('dialog'), ON).to.equal(null);
    adopt(root);
    const answer = confirm({ title: 'Publish?', parent: root });
    const dialog = root.querySelector('dialog');
    expect([dialog.matches(':modal'), document.documentElement.hasAttribute('data-vera-locked'), dialog.getAttribute('aria-labelledby') === root.querySelector('h2').id], ON).to.deep.equal([true, true, true]);
    root.querySelector('[data-vera-part="confirm"]').click();
    expect(await answer, ON).to.equal(true);
    await until(() => root.querySelector('dialog') === null, `${ON}: the dialog to leave the root`, 4000);
  } finally {
    host.remove();
  }
});
