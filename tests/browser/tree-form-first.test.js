/**
 * **`./form` first: no `tree-form-too-late`, and the tree submits**, then the plain entry imported after it stands down
 * without a throw or a warning (it is the order the README asks for). The pair of `tree-form-late.test.js`; each order is its own page, since a tag is defined once per page.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const said = [];
const warn = console.warn;

describe('tree-form-first', () => {
  before(async () => {
    console.warn = (...args) => said.push(String(args[0]));
    await import('@vera-components/tree/form');
    await import('@vera-components/tree');
    console.warn = warn;
  });

  it(`${ON}: no tree-form-too-late, and the tree submits its choice`, async () => {
    expect(said.filter((line) => line.includes('tree-form-too-late') || line.includes('defined-twice')), `${ON}: ${JSON.stringify(said)}`).to.deep.equal([]);
    expect(customElements.get('vera-tree').formAssociated === true, `${ON}: the form entry holds the tag`).to.equal(true);
    const form = document.createElement('form');
    form.innerHTML = '<vera-tree aria-label="S" selection="single" name="section"><ul><li data-value="a" aria-selected="true"><span>A</span></li></ul></vera-tree>';
    const own = HTMLElement.prototype.attachInternals;
    let attached = 0;
    HTMLElement.prototype.attachInternals = function (...args) {
      attached++;
      return own.apply(this, args);
    };
    try {
      document.body.append(form);
      await frame();
    } finally {
      HTMLElement.prototype.attachInternals = own;
    }
    expect(new FormData(form).getAll('section'), ON).to.deep.equal(['a']);
    expect(attached, `${ON}: one attach, the count tree-form-late reads as 0`).to.equal(1);
    form.remove();
  });
});
