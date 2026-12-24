/**
 * **What the lean host's server pass writes into its sheet is one declaration at a time, as in the page.** A browser takes a value
 * through `setProperty`, which drops one that is no value; the server writes text, so its sheet (`host/text-sheet.ts`) asks each name and
 * value itself. Both server entries, each over `parsePage`'s document and over jsdom's, with that document's own `document` global.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { parsePage } from '@verajs/ssr';
import { isProduction, load } from './dist.mjs';

const { motionHost } = await load('motion/host');
const { intersection } = await load('motion/intersection');
const { springs } = await load('motion/springs');
const { keyframes } = await load('motion/keyframes');
const ENTRIES = { 'host-ssr': (await load('motion/host-ssr')).renderHostMotion, ssr: (await load('motion/ssr')).renderHostMotion };
const PAGE = '<!doctype html><html><head><title>t</title></head><body><p></p></body></html>';
const serverDocument = globalThis.document;
const DOMS = {
  parsePage: () => ({ page: parsePage(PAGE), global: serverDocument }),
  jsdom: () => {
    const page = new JSDOM(PAGE).window.document;
    return { page, global: page };
  },
};

/** The sheet of one element with `value`, as each entry writes it over each DOM: one answer, or the row fails here. */
const served = (value, { wire = [], options = {} } = {}) => {
  const answers = [];
  for (const entry in ENTRIES)
    for (const dom in DOMS) {
      const { page, global } = DOMS[dom]();
      const element = page.querySelector('p');
      element.setAttribute('data-vd-motion', value);
      globalThis.document = global;
      try {
        const { rendered, problems } = ENTRIES[entry](page, { wire: [motionHost({ play: 0.6, allowUrls: false, ...options }), intersection, ...wire] });
        const sheet = [...page.querySelectorAll('style')].map((style) => style.textContent).join('\n');
        answers.push([`${entry} over ${dom}`, { rendered, problems, sheet }]);
      } finally {
        globalThis.document = serverDocument;
      }
    }
  assert.equal(answers.length, 4, 'CONTROL: two entries, two DOMs');
  for (const [name, answer] of answers) assert.deepEqual(answer, answers[0][1], `${name} answers as ${answers[0][0]}`);
  return answers[0][1];
};

/** Every opening brace of the sheet starts a rule the host wrote: under its own name, or a block that holds such rules. */
const onlyItsOwn = (sheet) => {
  for (const line of sheet.split('\n')) {
    if (line === '}' || /^@(?:media|supports) [^{}]*\{$/.test(line)) continue;
    assert.match(line, /^(?:[^{}]*\[data-vm-motion="vm[0-9a-z]{14}"\][^{}]*\{[^{}]*\}|@keyframes vm[0-9a-z]{14}[-\w]* \{ (?:[\d.]+% \{[^{}]*\} ?)+\})$/, sheet);
  }
};

const FADE = "keyframes: { opacity: '0, 1' }";
const LEFT_OUT = [
  ['an ease that closes the rule', `{ ${FADE}, ease: 'linear } .page { color: red' }`, ['transition-timing-function']],
  ['an ease with a second declaration', `{ ${FADE}, ease: 'linear; color: red' }`, ['transition-timing-function']],
  ['a perspective that closes the rule', "{ keyframes: { 'rotate-x': '0, 45' }, perspective: '1px)); } .page { color: red' }", ['transform', 'transform']],
  ['a key that closes the rule', "{ keyframes: { '} .page { color': 'red, blue' } }", ['} .page { color', 'transition-property', '} .page { color']],
  ['a value that opens a comment', "{ keyframes: { color: 'blue, red /*' } }", ['color']],
  ['a value with a string a line break ends', "{ keyframes: { 'font-family': 'serif, \"a\n} .page \"' } }", ['font-family']],
  ['a value that says !important', "{ keyframes: { color: 'blue, red !important' } }", ['color']],
];
for (const [name, value, left] of LEFT_OUT)
  test(`${name} is left out, and the rest of the motion is served`, () => {
    const { rendered, problems, sheet } = served(value);
    assert.equal(rendered, 1);
    onlyItsOwn(sheet);
    assert.ok(!/\.page|color: red|\/\*|important/.test(sheet), sheet);
    assert.ok(sheet.includes('transition-duration: 0.6s;'), `CONTROL: its other declarations stand: ${sheet}`);
    /** Once for each text, however many rules it would stand in. */
    assert.deepEqual(problems.map(({ code, args }) => [code, args[0]]).sort(), isProduction ? [] : left.map((property) => ['motion-invalid-css', property]).sort());
  });

/** The rest rule holds exactly this. */
const onlyDeclares = (sheet, property, value) => assert.ok(sheet.includes(`{ ${property}: ${value};`), `${property}: ${value} in ${sheet}`);
test('what stands as one declaration is written byte for byte', () => {
  const eases = ['ease-in-out', 'cubic-bezier(0.2, 0, 0, 1.4)', 'steps(4, jump-end)', 'linear(0, 0.4 20%, 1.1 60%, 1)'];
  for (const ease of eases) {
    const { sheet, problems } = served(`{ ${FADE}, ease: '${ease}' }`);
    assert.ok(sheet.includes(`transition-timing-function: ${ease};`), sheet);
    assert.deepEqual(problems, [], ease);
  }
  const values = [
    ['width', 'calc(100% - (2 * var(--gap, 1rem)))'],
    ['color', 'color-mix(in oklab, red 20%, #00f8)'],
    ['content', '"} /* "'],
    ['font-family', '"Caf\u00e9 \\26  B"'],
    ['--card-tone', 'red'],
    ['background-image', 'linear-gradient(90deg, #000 0%, transparent)'],
  ];
  for (const [property, value] of values) {
    const { sheet, problems } = served(`{ keyframes: { '${property}': '${value}, inherit' } }`);
    onlyDeclares(sheet, property, value);
    assert.deepEqual(problems, [], value);
  }
  for (const address of ['url("a b.png")', 'url(https://example.com/a.png?x=1&y=2#z)', 'url( ../a.png )']) {
    const { sheet, problems } = served(`{ keyframes: { 'background-image': '${address}, none' } }`, { options: { allowUrls: true } });
    onlyDeclares(sheet, 'background-image', address);
    assert.deepEqual(problems, [], address);
  }
});

test("a spring's curve and its fallback are both written", () => {
  const { sheet, problems } = served(`{ ${FADE}, ease: 'spring(0.4)' }`, { wire: [springs] });
  assert.match(sheet, /transition-timing-function: linear\([\d., %-]+\);/);
  assert.deepEqual(problems, []);
});

test('a list between its ends is asked too: one stop is left out and the others stand', () => {
  const { rendered, sheet } = served("{ keyframes: { color: 'blue, red /*, green' } }", { wire: [keyframes] });
  assert.equal(rendered, 1);
  onlyItsOwn(sheet);
  assert.match(sheet, /@keyframes [^\n]*0% \{ color: blue; \}[^\n]*50% \{ {2}\}[^\n]*100% \{ color: green; \}/, sheet);
});

test('a gate whose string holds a brace is served under it', () => {
  const { rendered, sheet, problems } = served(`{ ${FADE}, when: '[data-x="{"] *' }`);
  assert.equal(rendered, 1);
  assert.match(sheet, /^:where\(\[data-x="\{"\] \*\)\[data-vm-motion="vm[0-9a-z]{14}"\]:is\([^{}]*\) \{ filter: opacity\(1\); \}$/m);
  assert.deepEqual(problems, []);
});

test('a gate with a string a line break ends is refused, and nothing of it is written', () => {
  for (const state of ['', ':hover']) {
    const { rendered, sheet, problems } = served(`{ ${FADE}, when: '.a${state}[b="x\n} .page { color: red } .q[c=""]' }`);
    assert.equal(rendered, 0);
    assert.equal(sheet, '');
    assert.deepEqual(problems.map(({ code }) => code), isProduction ? [] : ['motion-setting-selector']);
  }
});
