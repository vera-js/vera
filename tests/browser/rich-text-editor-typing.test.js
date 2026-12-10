/**
 * **Markdown as you type, from real keys in a real engine**: `# ` makes a heading, `**b**` makes bold, and Backspace right after a rule gives
 * back the characters; the editor without the plugin keeps `# ` as text (the CONTROL that the keys reach the rules, not the editor). Every rule
 * and the text that stays text are the jsdom file's.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { typing } from '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor-typing.js';
import { ON } from './engine.js';
import { until } from './until.js';

let box;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

/** A live editor over an empty paragraph, with the typing plugin or without it, the caret in the paragraph. */
const place = async (withTyping) => {
  const host = document.createElement('vera-rich-text-editor');
  host.setAttribute('load', 'eager');
  if (withTyping) host.plugins = [typing()];
  const field = host.appendChild(document.createElement('textarea'));
  field.setAttribute('aria-label', 'Text');
  field.value = '<p></p>';
  box.append(host);
  await until(() => host.getAttribute('data-vera-state') === 'live', 'the load', 3000);
  const editor = host.querySelector('[data-vera-part="editor"]');
  editor.focus();
  await until(() => editor.contains(getSelection().anchorNode), 'the caret in the text', 2000);
  return { field, editor };
};

describe('rich-text-editor markdown as you type', () => {
  it('without the plugin, "# " is typed text (CONTROL)', async () => {
    const { field } = await place(false);
    await sendKeys({ type: '# a' });
    await until(() => field.value === '<p># a</p>', `${ON}: "# a" as typed`, 2000);
  });

  it('"# " makes a heading, and Backspace right after it gives back "# "', async () => {
    const { field } = await place(true);
    await sendKeys({ type: '# ' });
    await until(() => field.value === '<h1></h1>', `${ON}: a heading`, 2000);
    await sendKeys({ press: 'Backspace' });
    await until(() => field.value === '<p># </p>', `${ON}: the characters back`, 2000);
  });

  it('"**b**" makes bold as the closing star is typed, and what follows is plain', async () => {
    const { field } = await place(true);
    await sendKeys({ type: 'a **b** c' });
    await until(() => field.value === '<p>a <strong>b</strong> c</p>', `${ON}: bold, then plain`, 2000);
  });
});
