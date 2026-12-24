/**
 * **The page's own fieldset as a tag field, in the three engines**: its look held to the tag's, one added later served by the start of an animation, real keys, and what the form submits. The rest
 * is the tag's rows (`tag-input.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/tag-input';
import '@vera-components/tag-input/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/tag-input/dist/vera-tag-input.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let form;
const mount = (markup) => {
  form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = markup;
  return form;
};
afterEach(() => form?.remove());
const inner = (id) => `<legend>T</legend><ul data-vera-part="list">${['css', 'html'].map((value) => `<li><label><input type="checkbox" name="${id}" value="${value}" checked> ${value}</label></li>`).join('')}</ul><label>Add <input id="${id}" name="${id}"></label>`;
const served = (host) => until(() => host.querySelector('[data-vera-part="remove"]') !== null, `${ON}: served`, 4000);
const look = (node, names, more = '') => names.map((name) => `${name}:${getComputedStyle(node, more)[name]}`).join(';');

describe('the page\'s own tag field', () => {
  it('looks as it does in the tag (CONTROL: with look none it does not)', async () => {
    const [tag, plain, none] = mount(`<vera-tag-input><fieldset>${inner('t')}</fieldset></vera-tag-input><fieldset data-vera-tag-input>${inner('p')}</fieldset><fieldset data-vera-tag-input data-vera-look="none">${inner('n')}</fieldset>`).children;
    await Promise.all([tag, plain, none].map(served));
    const read = (host) => {
      const [list, row, button] = ['ul', 'li', 'button'].map((name) => host.querySelector(name));
      return [
        look(list, ['display', 'columnGap', 'listStyleType', 'marginTop', 'paddingLeft', 'height']),
        look(row, ['display', 'borderTopWidth', 'borderTopColor', 'borderTopLeftRadius', 'backgroundColor', 'paddingLeft', 'width', 'height']),
        look(button, ['display', 'width', 'height', 'borderTopWidth', 'backgroundColor', 'cursor']),
        getComputedStyle(button, '::before').content,
      ].join('\n');
    };
    expect(read(plain), ON).to.equal(read(tag));
    expect(read(none), `${ON}: CONTROL`).to.not.equal(read(tag));
  });

  it('one added later: real keys add a tag, two of Backspace take one out, and the form has the rest', async () => {
    const host = mount(`<fieldset data-vera-tag-input>${inner('q')}</fieldset>`).firstChild;
    await served(host);
    document.getElementById('q').focus();
    await sendKeys({ type: 'js,ts' });
    await sendKeys({ press: 'Enter' });
    expect(new FormData(form).getAll('q'), ON).to.deep.equal(['css', 'html', 'js', 'ts']);
    await sendKeys({ press: 'Backspace' });
    expect(document.activeElement.getAttribute('aria-label'), `${ON}: the first goes to the last tag`).to.equal('Remove ts');
    await sendKeys({ press: 'Backspace' });
    expect(new FormData(form).getAll('q'), ON).to.deep.equal(['css', 'html', 'js']);
  });
});
