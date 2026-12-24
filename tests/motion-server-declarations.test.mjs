/**
 * **The lean host's server pass writes a motion whole, or leaves it to the client whole.** A browser takes a value through
 * `setProperty`, which drops one that is no value; the server writes text, so its sheet (`host/text-sheet.ts`) asks each name, value and
 * gate itself. The client adopts what is served by name and writes nothing of it, so a motion with one part missing would rest where
 * nothing moves it: such a motion has no rule and no mark. Both server entries, each over `parsePage`'s document and over jsdom's,
 * with that document's own `document` global.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import { parsePage } from '@verajs/ssr';
import { isProduction, load } from './dist.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';

const { motionHost } = await load('motion/host');
const { intersection } = await load('motion/intersection');
const { springs } = await load('motion/springs');
const { keyframes } = await load('motion/keyframes');
const ENTRIES = { 'host-ssr': (await load('motion/host-ssr')).renderHostMotion, ssr: (await load('motion/ssr')).renderHostMotion };
const PAGE = '<!doctype html><html><head><title>t</title></head><body></body></html>';
const serverDocument = globalThis.document;
const DOMS = {
  parsePage: () => ({ page: parsePage(PAGE), global: serverDocument }),
  jsdom: () => {
    const page = new JSDOM(PAGE).window.document;
    return { page, global: page };
  },
};

/**
 * What is served of elements with these values, in order, by each entry over each DOM: one answer, or the row fails here. `distinct` takes a
 * problem's repeats out first: a gate the document's own parser refuses is named for each element, and one the sheet refuses once a page.
 */
const served = (values, { wire = [], options = {}, distinct = false } = {}) => {
  const answers = [];
  for (const entry in ENTRIES)
    for (const dom in DOMS) {
      const { page, global } = DOMS[dom]();
      const elements = [values].flat().map((value) => {
        const element = page.createElement('p');
        element.setAttribute('data-vd-motion', value);
        page.body.appendChild(element);
        return element;
      });
      globalThis.document = global;
      try {
        const { rendered, skipped, problems } = ENTRIES[entry](page, { wire: [motionHost({ play: 0.6, allowUrls: false, ...options }), intersection, ...wire] });
        const told = distinct ? [...new Map(problems.map((problem) => [JSON.stringify(problem), problem])).values()] : problems;
        const sheet = [...page.querySelectorAll('style')].map((style) => style.textContent).join('\n');
        const marks = elements.map((element) => element.getAttribute('data-vm-motion'));
        answers.push([`${entry} over ${dom}`, { rendered, skipped, problems: told, sheet, marks }]);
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
const ORDINARY = `{ ${FADE}, ease: 'ease-in' }`;
/** Each with the property development names, or `when` for a gate, once for each text of it that can't be written. */
const LEFT = [
  ['an ease that closes the rule', `{ ${FADE}, ease: 'linear } .page { color: red' }`, ['transition-timing-function']],
  ['an ease with a second declaration', `{ ${FADE}, ease: 'linear; color: red' }`, ['transition-timing-function']],
  ['a perspective that closes the rule', "{ keyframes: { 'rotate-x': '0, 45' }, perspective: '1px)); } .page { color: red' }", ['transform', 'transform']],
  ['a key that closes the rule', "{ keyframes: { '} .page { color': 'red, blue' } }", ['} .page { color', 'transition-property', '} .page { color']],
  ['a value that opens a comment', "{ keyframes: { color: 'blue, red /*' } }", ['color']],
  ['a value with a string a line break ends', "{ keyframes: { 'font-family': 'serif, \"a\n} .page \"' } }", ['font-family']],
  ['a value that says !important', "{ keyframes: { color: 'blue, red !important' } }", ['color']],
  ['a value a browser takes, its comment left open', "{ keyframes: { width: '0px, 1px /*' } }", ['width']],
  ['a gate with an escape in a function name', `{ ${FADE}, when: ':n\\6ft(.x)' }`, ['when']],
];
const named = (problems) => problems.map(({ args }) => args[0]).sort();
for (const [name, value, texts] of LEFT)
  test(`${name}: the motion is the client's whole, and the others are served as they would be alone`, () => {
    const alone = served(ORDINARY);
    assert.ok(alone.rendered === 1 && alone.sheet.includes('transition-timing-function: ease-in;') && alone.marks[0], 'CONTROL: the ordinary one is served');
    onlyItsOwn(alone.sheet);

    const only = served(value);
    assert.deepEqual([only.rendered, only.skipped, only.sheet, only.marks], [0, 1, '', [null]]);
    /** Once for each text, however many rules it would stand in. */
    assert.deepEqual(named(only.problems), isProduction ? [] : [...texts].sort());

    /** On two elements, with the ordinary one after, between and before: the blocks the sheet shares are begun by either. */
    for (const at of [0, 1, 2]) {
      const values = [value, value];
      values.splice(at, 0, ORDINARY);
      const { rendered, skipped, sheet, marks, problems } = served(values, { distinct: true });
      assert.deepEqual([rendered, skipped, sheet], [1, 2, alone.sheet], `the ordinary one at ${at}`);
      assert.deepEqual(marks, values.map((each) => (each === ORDINARY ? alone.marks[0] : null)));
      assert.deepEqual(problems, only.problems, 'the same ones, and no other');
    }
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
    ['--card-tone', 'red'],
    ['background-image', 'linear-gradient(90deg, #000 0%, transparent)'],
  ];
  for (const [property, value] of values) {
    const { sheet, problems } = served(`{ keyframes: { '${property}': '${value}, inherit' } }`);
    onlyDeclares(sheet, property, value);
    assert.deepEqual(problems, [], value);
  }
  /** An escape could spell an address, so it is served only where the page allows those. */
  const [property, escaped] = ['font-family', '"Caf\u00e9 \\26  B"'];
  const asked = `{ keyframes: { '${property}': '${escaped}, inherit' } }`;
  const allowed = served(asked, { options: { allowUrls: true } });
  onlyDeclares(allowed.sheet, property, escaped);
  assert.deepEqual(allowed.problems, []);
  const refused = served(asked);
  assert.deepEqual([refused.rendered, refused.sheet, refused.problems], [0, '', isProduction ? [] : [{ code: 'motion-url-refused', args: [property] }]]);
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

test('a stop between two ends is asked too, and its whole list is left', () => {
  const wire = [keyframes];
  const list = (middle) => `{ keyframes: { color: 'blue, ${middle}, green' } }`;
  const control = served(list('red'), { wire });
  assert.match(control.sheet, /@keyframes [^\n]*0% \{ color: blue; \}[^\n]*50% \{ color: red; \}[^\n]*100% \{ color: green; \}/, 'CONTROL: a list is served');
  onlyItsOwn(control.sheet);
  const only = served(list('red /*'), { wire });
  assert.deepEqual([only.rendered, only.skipped, only.sheet, only.marks], [0, 1, '', [null]]);
  assert.deepEqual(named(only.problems), isProduction ? [] : ['color']);
  const both = served([list('red /*'), list('red')], { wire });
  assert.deepEqual([both.rendered, both.skipped, both.sheet, both.marks], [1, 1, control.sheet, [null, control.marks[0]]]);
});

test('a gate whose string holds a brace is served under it', () => {
  const { rendered, sheet, problems } = served(`{ ${FADE}, when: '[data-x="{"] *' }`);
  assert.equal(rendered, 1);
  assert.match(sheet, /^:where\(\[data-x="\{"\] \*\)\[data-vm-motion="vm[0-9a-z]{14}"\]:is\([^{}]*\) \{ filter: opacity\(1\); \}$/m);
  assert.deepEqual(problems, []);
});

test('a gate with a string a line break ends is refused, and nothing of it is written', () => {
  for (const state of ['', ':hover']) {
    const { rendered, skipped, sheet, problems } = served(`{ ${FADE}, when: '.a${state}[b="x\n} .page { color: red } .q[c=""]' }`);
    assert.deepEqual([rendered, skipped, sheet], [0, 1, '']);
    assert.deepEqual(problems.map(({ code }) => code), isProduction ? [] : ['motion-setting-selector']);
  }
});

/**
 * **The short test of a plain value takes nothing the whole check refuses.** `PLAIN` answers for most values before `contained` is
 * asked, so one it took wrongly would be written with nothing else looking. Both are read from the source: neither is exported.
 */
test('a value the short test takes is one the whole check takes, on made-up texts (CONTROL: three wider tests are caught)', () => {
  const read = (file) => readFileSync(new URL(`../packages/motion/src/${file}`, import.meta.url), 'utf8');
  const schema = read('schema.ts');
  const from = schema.indexOf('const TOKEN =');
  const check = schema.slice(from, schema.indexOf('\n};\n', schema.indexOf('export const contained =')) + 4).replace('export const', 'const');
  const contained = new Function(`${ts.transpile(check)}; return contained;`)();
  const literal = (name) => new Function(`return ${new RegExp(`^const ${name} = (/.*/[a-z]*);$`, 'm').exec(read('host/text-sheet.ts'))[1]};`)();
  const [plain, address] = [literal('PLAIN'), literal('PLAIN_URL')];
  const whole = (text) => contained(text.replace(address, 'u()'));
  const wider = { 'no word on url': /^(?:[\w.%# ,+-]|\([\w.%# ,+-]*\))*$/, 'a brace': /^[\w.%# ,+{}-]*$/, 'a backslash': /^[\w.%# ,+\\-]*$/ };
  const PARTS = ['url', 'URL(', 'uRl', 'u', 'rl', '(', ')', '(', ')', 'red', '1px', ' ', ',', '%', '#fff', '-', '+', '.', 'a_b', '\\', '"', "'", '/', '/*', '*/', ':', ';', '{', '}', '!', '<', '[', ']', '\n', '\u00e9', '\0', 'calc', 'var(--a)', '0.5'];
  for (const seed of extendSeeds([7, 1912])) {
    let state = seed;
    const random = (below) => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * below | 0;
    };
    let taken = 0;
    const caught = Object.fromEntries(Object.keys(wider).map((name) => [name, 0]));
    for (let i = 0; i < 100000; i++) {
      const text = Array.from({ length: 1 + random(7) }, () => PARTS[random(PARTS.length)]).join('');
      const stays = whole(text);
      if (plain.test(text)) {
        taken++;
        assert.equal(stays, true, `seed ${seed}: ${JSON.stringify(text)}`);
      }
      for (const name in wider) if (!stays && wider[name].test(text)) caught[name]++;
    }
    assert.ok(taken > 5000, `CONTROL: seed ${seed} made ${taken} plain texts`);
    for (const name in caught) assert.ok(caught[name] > 0, `CONTROL: seed ${seed}, ${name}: ${caught[name]} caught`);
  }
});
