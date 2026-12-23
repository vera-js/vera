/**
 * **The plain entry first, then `./form`: one `tree-form-too-late` warning, and a tree that submits nothing**, since a
 * defined tag cannot become form-associated. Its pair, `tree-form-first.test.js`, imports `./form` first. Each order is
 * its own page: a tag is defined once per page. The warning is development's; the other row holds in both builds.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const said = [];
const warn = console.warn;
let thrown = null;

describe('tree-form-late', () => {
  before(async () => {
    console.warn = (...args) => said.push(String(args[0]));
    await import('@vera-components/tree');
    try {
      await import('@vera-components/tree/form');
    } catch (error) {
      thrown = error;
    }
    console.warn = warn;
  });

  it('the form entry after the plain one says tree-form-too-late, once', () => {
    expect(said.filter((line) => line.startsWith('[vera]') && line.includes('tree-form-too-late')).length, `${ON}: ${JSON.stringify(said)}`).to.equal(1);
  });

  it('the form entry after the plain one does not throw, and the tree submits nothing and attaches no internals', async () => {
    expect(thrown, `${ON}: the form entry's import did not throw`).to.equal(null);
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
      form.querySelector('li').querySelector('span').click();
      await frame();
    } finally {
      HTMLElement.prototype.attachInternals = own;
    }
    expect(form.querySelector('[role="tree"]') !== null, `${ON}: CONTROL, the plain tree is wired`).to.equal(true);
    expect([...new FormData(form).keys()], ON).to.deep.equal([]);
    expect(attached, `${ON}: the plain tree never attaches internals`).to.equal(0);
    form.remove();
  });
});
