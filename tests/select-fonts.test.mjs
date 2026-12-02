/** **`@vera-components/select/fonts`**: quoting by the spec's own bad cases, the first family of a stack, a saved one that is not there, and when a preview's font is set. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { firstFamily, fontOptions, quoteFamily } from '../packages/components/select/src/fonts.ts';

const NAMES = ['Inter', 'Hawaii 5-0', 'Micro 5', 'Red/Black', 'Ahem!', 'serif', 'inherit', 'A "quoted" one', 'Back\\slash', 'With, comma', 'ends in \\', 'two\nlines', "It's", 'é'];

test('a name survives the quotes and comes back, whatever is in it', () => {
  for (const name of NAMES) {
    const quoted = quoteFamily(name);
    assert.match(quoted, /^"(?:\\[^\n]|[^"\\\n])*"$/, name);
    assert.equal(firstFamily(`${quoted}, sans-serif`), name);
  }
});

test('the first family of a stack', () => {
  for (const [stack, first] of [
    ['Arial, Helvetica, sans-serif', 'Arial'],
    ["'Open Sans',serif", 'Open Sans'],
    ['  "A, B" , serif', 'A, B'],
    ['var(--font, "X", serif), y', 'var(--font, "X", serif)'],
    ['Segoe UI', 'Segoe UI'],
    ['Micro\\ 5, serif', 'Micro 5'],
    ['A\\,B, serif', 'A,B'],
    ['"two \\\nlines", serif', 'two lines'],
    ['', ''],
  ])
    assert.equal(firstFamily(stack), first, stack);
});

const OPTIONS = [
  { label: 'Inter', value: '"Inter", sans-serif' },
  { label: 'Serif', value: 'serif', iconAfter: 'mine' },
];

test('on a server the options are as given, and a saved stack that none has is added first', () => {
  assert.deepEqual(fontOptions(OPTIONS), OPTIONS);
  assert.deepEqual(fontOptions(OPTIONS, { value: 'serif' }), OPTIONS, 'CONTROL: one has it');
  assert.deepEqual(fontOptions(OPTIONS, { value: '"Old One", serif', missing: 'Weg' })[0], { label: 'Old One', value: '"Old One", serif', description: 'Weg' });
});

test('a preview has no font until its row is in sight and drawn, and an iconAfter of the page stays', () => {
  const { window } = new JSDOM('<div part="menu" data-state="closed"></div>');
  const watched = [];
  let tell;
  window.IntersectionObserver = class {
    constructor(call) {
      tell = call;
    }
    observe(node) {
      watched.push(node);
    }
    unobserve(node) {
      watched.splice(watched.indexOf(node), 1);
    }
  };
  let seen = false;
  window.HTMLElement.prototype.checkVisibility = () => seen;
  globalThis.document = window.document;
  try {
    const menu = window.document.querySelector('div');
    const [inter, serif] = fontOptions(OPTIONS, { sample: 'Ag' });
    assert.equal(serif.iconAfter, 'mine');
    const node = inter.iconAfter;
    menu.append(node);
    assert.deepEqual([node.textContent, node.style.fontFamily, watched.length], ['Ag', '', 1]);
    tell([{ isIntersecting: false, target: node }]);
    assert.equal(watched.length, 1);
    tell([{ isIntersecting: true, target: node }]);
    assert.deepEqual([node.style.fontFamily, watched.length], ['', 0], 'in a menu that is not drawn');
    /** Each call has an observer of its own. */
    const first = tell;
    const late = fontOptions([{ label: 'Late', value: 'Late' }])[0].iconAfter;
    const open = window.document.body.appendChild(window.document.createElement('div'));
    open.setAttribute('part', 'menu');
    open.setAttribute('data-state', 'open');
    open.append(late);
    tell([{ isIntersecting: true, target: late }]);
    assert.match(late.style.fontFamily, /Late/, 'in a menu that is open and still fading in');
    seen = true;
    menu.setAttribute('data-state', 'open');
    return Promise.resolve().then(() => {
      assert.equal(watched.length, 1, 'watched again once it opens');
      first([{ isIntersecting: true, target: node }]);
      assert.match(node.style.fontFamily, /Inter/);
    });
  } finally {
    delete globalThis.document;
  }
});

test('preview: another family for it, or none', () => {
  const { window } = new JSDOM('');
  globalThis.document = window.document;
  try {
    const all = fontOptions([OPTIONS[0], { label: 'B', value: 'b' }], { preview: ({ label }) => (label === 'B' ? null : '"Inter Names"') });
    assert.match(all[0].iconAfter.style.fontFamily, /Inter Names/, 'with no IntersectionObserver at once');
    assert.equal('iconAfter' in all[1], false);
  } finally {
    delete globalThis.document;
  }
});
