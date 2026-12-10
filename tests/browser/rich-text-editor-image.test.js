/**
 * **Images in a real engine**: a page's button puts a figure in, the picture is drawn, and the keys the user types go into its caption.
 * Reading, writing, alt text and uploads are the jsdom file's.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/rich-text-editor/dist/development/vera-rich-text-editor.js';
import { ON } from './engine.js';
import { until } from './until.js';

const ADDRESS = '/pictures/cat.png';

let box;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());

describe('rich-text-editor images', () => {
  it('a page\'s button puts a figure after the caret\'s block, and what is typed next is its caption', async () => {
    box.innerHTML = `<vera-rich-text-editor load="eager"><button type="button" data-format="image" value="${ADDRESS}">Image</button><textarea aria-label="Text"></textarea></vera-rich-text-editor>`;
    const host = box.querySelector('vera-rich-text-editor');
    const field = host.querySelector('textarea');
    field.value = '<p>one</p>';
    await until(() => host.getAttribute('data-vera-state') === 'live', 'the load', 3000);
    const editor = host.querySelector('[data-vera-part="editor"]');
    const text = editor.querySelector('p').firstChild;
    editor.focus();
    getSelection().collapse(text, 3);
    await until(() => getSelection().anchorNode === text, 'the caret in the text', 2000);
    host.querySelector('[data-format="image"]').click();
    await until(() => editor.querySelector('figure img') !== null, 'the figure', 2000);
    expect(editor.querySelector('figure img').getAttribute('src'), ON).to.equal(ADDRESS);
    await sendKeys({ type: 'Our cat' });
    await until(() => field.value === `<p>one</p>\n<figure><img src="${ADDRESS}" alt=""><figcaption>Our cat</figcaption></figure>`, 'the caption typed', 2000);
  });
});
