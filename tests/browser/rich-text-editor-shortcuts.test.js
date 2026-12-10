/**
 * **The keyboard shortcuts panel in a real engine**: Shift+Alt+H in the text opens the page's dialog with the table in it, and closing the
 * dialog puts the focus back in the text. The table's rows are the jsdom file's.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { shortcuts } from '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor-shortcuts.js';
import { ON } from './engine.js';
import { until } from './until.js';

let box;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

describe('rich-text-editor keyboard shortcuts', () => {
  it('Shift+Alt+H opens the page\'s dialog with the keys in it; closing it puts the focus back in the text', async () => {
    box.innerHTML = '<dialog aria-label="Keyboard shortcuts"><form method="dialog"><button>Close</button></form></dialog>';
    const dialog = box.querySelector('dialog');
    const host = document.createElement('vera-rich-text-editor');
    host.setAttribute('load', 'eager');
    host.plugins = [shortcuts(dialog)];
    const field = host.appendChild(document.createElement('textarea'));
    field.setAttribute('aria-label', 'Text');
    field.value = '<p>one</p>';
    box.append(host);
    await until(() => host.getAttribute('data-vera-state') === 'live', 'the load', 3000);
    const editor = host.querySelector('[data-vera-part="editor"]');
    expect(dialog.querySelectorAll('tbody tr').length > 5, `${ON}: CONTROL, the table is drawn`).to.equal(true);
    expect(dialog.open, `${ON}: CONTROL, closed at first`).to.equal(false);
    editor.focus();
    await sendKeys({ press: 'Shift+Alt+KeyH' });
    await until(() => dialog.open, 'the dialog open', 2000);
    await sendKeys({ press: 'Escape' });
    await until(() => !dialog.open && editor.contains(document.activeElement) || document.activeElement === editor, 'the focus back in the text', 2000);
  });
});
