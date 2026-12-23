/**
 * **Typographic signs as one types** (`./typography`), in jsdom, from source, in the element itself, letter by letter through the editor's own input
 * handlers: each language's quotes, each rule and what turns it off, where nothing is changed, and the way back. Real keys and a composition are the
 * browser suite's.
 */
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

const at = (path) => new URL(path, import.meta.url).href;
const EDITOR = '../packages/components/markdown-editor/src/';
registerHooks({
  resolve: (specifier, context, next) => {
    const own = /^@verajs\/([\w-]+)$/.exec(specifier)?.[1];
    if (own !== undefined) return next(at(`../packages/${own}/src/index.ts`), context);
    if (specifier === '@vera-components/markdown-editor/live') return next(at(`${EDITOR}live/live.ts`), context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'Window', 'document', 'customElements', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { undo, undoDepth } = await import('@codemirror/commands');
const { markdown, markdownLanguage } = await import('@codemirror/lang-markdown');
const { EditorSelection, EditorState } = await import('@codemirror/state');
const { EditorView } = await import('@codemirror/view');
await import(at(`${EDITOR}register.ts`));
const { typography } = await import(at(`${EDITOR}typography/typography.ts`));

let boxes = [];
afterEach(() => {
  for (const box of boxes) box.remove();
  boxes = [];
});
const open = async (text = '', { lang = '', options, more = [] } = {}) => {
  const box = document.body.appendChild(document.createElement('div'));
  boxes.push(box);
  if (lang !== '') box.lang = lang;
  const host = document.createElement('vera-markdown-editor');
  const field = host.appendChild(document.createElement('textarea'));
  field.setAttribute('aria-label', 'Text');
  field.value = text;
  host.plugins = [typography(options), ...more];
  box.append(host);
  assert.equal(await host.ready(), true, 'CONTROL: the live editor is there');
  const view = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
  view.focus();
  view.dispatch({ selection: { anchor: text.length } });
  const inputs = [];
  field.addEventListener('input', () => inputs.push(field.value));
  return { host, field, view, inputs };
};
/** As the editor does with a letter: each handler is asked, in order, and with none the letter goes in. */
const type = ({ view }, text, userEvent = 'input.type') => {
  for (const each of text) {
    const { from, to } = view.state.selection.main;
    let made;
    const insert = () => (made ??= view.state.update({ ...view.state.replaceSelection(each), userEvent }));
    if (!view.state.facet(EditorView.inputHandler).some((handler) => handler(view, from, to, each, insert))) view.dispatch(insert());
  }
};
const press = ({ view }, key) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  view.contentDOM.dispatchEvent(event);
  return event.defaultPrevented;
};
const typed = async (text, settings, before = '') => {
  const one = await open(before, settings);
  type(one, text);
  return one.field.value;
};
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
const T = '\u202F';

test('the quotes of each language, and of a quote in a quote', async () => {
  const LANGUAGES = {
    '': '“a ‘b’ c”',
    en: '“a ‘b’ c”',
    'en-CH': '“a ‘b’ c”',
    nl: '“a ‘b’ c”',
    pt: '“a ‘b’ c”',
    'pt-BR': '“a ‘b’ c”',
    'pt-PT': '«a “b” c»',
    tr: '“a ‘b’ c”',
    de: '„a ‚b‘ c“',
    'de-AT': '„a ‚b‘ c“',
    'de-CH': '«a ‹b› c»',
    cs: '„a ‚b‘ c“',
    sk: '„a ‚b‘ c“',
    fr: `«${T}a “b” c${T}»`,
    'fr-CA': `«${T}a “b” c${T}»`,
    'fr-CH': '«a ‹b› c»',
    es: '“a ‘b’ c”',
    ca: '«a “b” c»',
    hr: '„a ‚b‘ c“',
    sr: '„a ’b’ c”',
    bs: '„a ‘b’ c”',
    ka: '„a «b» c“',
    mk: '„a ‚b‘ c“',
    'es-MX': '“a ‘b’ c”',
    'es-ES': '«a “b” c»',
    eu: '«a “b” c»',
    hy: '«a ‹b› c»',
    it: '«a “b” c»',
    el: '«a “b” c»',
    sv: '”a ’b’ c”',
    fi: '”a ’b’ c”',
    da: '”a ’b’ c”',
    no: '«a ‘b’ c»',
    nb: '«a ‘b’ c»',
    pl: '„a «b» c”',
    ro: '„a «b» c”',
    hu: '„a »b« c”',
    ru: '«a „b“ c»',
    uk: '«a „b“ c»',
    ar: '«a “b” c»',
    fa: '«a ‹b› c»',
    he: '"a \'b\' c"',
    ja: '"a \'b\' c"',
    'zh-Hant': '"a \'b\' c"',
  };
  for (const [lang, want] of Object.entries(LANGUAGES)) assert.equal(await typed('"a \'b\' c"', { lang }), want, lang);
});

test('dashes and an ellipsis: in every language but Chinese and Japanese', async () => {
  for (const [text, want] of [
    ['a -- b', 'a – b'], ['a---b', 'a—b'], ['1--2', '1–2'], ['wait...', 'wait…'], ['wait....', 'wait….'], ['...and', '…and'], ['- a -- b', '- a – b'], ['a - b', 'a - b'], ['a..', 'a..'],
  ]) {
    for (const lang of ['', 'de', 'fr', 'he']) assert.equal(await typed(text, { lang }), want, `${lang} ${text}`);
    assert.equal(await typed(text, { lang: 'ja' }), text);
  }
  assert.equal(await typed('a -----'), 'a -----', 'a drawn line');
  assert.equal(await typed('a --> b ---> c <-- d'), 'a --> b ---> c <-- d', 'arrows');
  assert.equal(await typed('npm i --save it'), 'npm i --save it', 'an option of a program');
  assert.equal(await typed('one--two'), 'one–two', 'CONTROL: not between words');
});

test('an apostrophe: in a word, for what was left out, and after a year; feet and inches stay', async () => {
  for (const [text, want] of [
    ["it's", 'it’s'], ["the dogs' ", 'the dogs’ '], ["'it's'", '‘it’s’'], ["the '90s", 'the ’90s'], ["in '68.", 'in ’68.'], ["'1984'", '‘1984’'], ["rock 'n' roll", 'rock ’n’ roll'],
    ["the 1990's", 'the 1990’s'], [`6' 2" and 12"`, `6' 2" and 12"`], ["6'x4'", "6'x4'"], ["6'10\"", "6'10\""], ['"in 1984"', '“in 1984”'], ["'in 1984'", '‘in 1984’'], ["'next'", '‘next’'],
  ])
    assert.equal(await typed(text), want, text);
  for (const [lang, text, want] of [
    ['nl', "'s avonds is 't stil", '’s avonds is ’t stil'],
    ['de', "'so geht's gut' und geht's", '‚so geht’s gut‘ und geht’s'],
    ['fr', "\"l'eau 'd'ici'\"", `«${T}l’eau “d’ici”${T}»`],
    ['it', "l'acqua", 'l’acqua'],
    ['sv', "'90-talet", '’90-talet'],
  ])
    assert.equal(await typed(text, { lang }), want, text);
});

test('a quote opens or closes by what stands before it', async () => {
  for (const [text, want] of [
    ['a "b"', 'a “b”'], ['("b")', '(“b”)'], ['["b"]', '[“b”]'], ['**"b"**', '**“b”**'], ['"**b**"', '“**b**”'], ['_"b"_', '_“b”_'], ['> "b"', '> “b”'], ['>"b"', '>“b”'], ['- "b"', '- “b”'],
    ['# "b"', '# “b”'], ['- [ ] "b"', '- [ ] “b”'], ['| "b" |"c"|', '| “b” |“c”|'], ['a---"b"', 'a—“b”'], ['"a---" b', '“a—” b'], ['"\'a\' b"', '“‘a’ b”'], ['"a \'b\'"', '“a ‘b’”'],
    ['"b," "c"', '“b,” “c”'], ['<b>"c"</b>', '<b>“c”</b>'], ['"`c`"', '“`c`”'], ['¡"b"!', '¡“b”!'], ['"b..."', '“b…”'],
  ])
    assert.equal(await typed(text), want, text);
  assert.equal(await typed('"שלום" "عالم"'), '“שלום” “عالم”', 'right to left, in the order of the text');
  assert.equal(await typed('"سلام"', { lang: 'ar' }), '«سلام»');
});

test('French: the space one types inside the quotes is theirs', async () => {
  for (const text of ['"mot"', '" mot "']) assert.equal(await typed(text, { lang: 'fr' }), `«${T}mot${T}»`, text);
  assert.equal(await typed('" word "'), '“ word “', 'CONTROL: not in English');
});

test('never in code, an address, a tag, front matter or Markdown\'s own signs', async () => {
  const SAME = [
    '`a "b" -- ...', '`` a ` "b"', '```\n"b" -- it\'s ...', '```js title="a"', '~~~\n"b"', 'a\n\n    "b" --', 'a `b\n"c" --', '`\\` `"a"', '<code>"a"', '<kbd>\'',
    '[a](b "title', "[a](b 'title", '[a](b "it (is"', '[a](b(c) "t"', '[a](<b c> "t"', '![a](b--c', '[a](b...c', '[a][b--c', '[[It\'s "here"', '[a]: b "title"', "[a]: b--c 'title'", '[a]:\n"b', '[a]: b\n"c" d', 'www.a.b/` `c--d',
    'https://a.b/c--d', 'https://a.b/c\'d"e', 'https://a.b/c...', 'http://a--', 'www.a.b/c--d', 'mailto:a--b', 'a@b.c\'d', 'file:///a--b', '<https://a.b/c--d',
    '<a href="b" title=\'c\'', '<a title="b > c" d="e"', '<div class="a"', '<div\n  class="a--b"', '<!-- "a" -- it\'s --', '<!-- a\n\n"b" --', 'a <!-- b > "c" --', 'a <1 `b> "c"', '<div>\n<!-- "a > b" -- "c"', '<script>\nlet a = "b"', '<style>\na { b: "c" }',
    '---\ntitle: "A -- b"\nit: \'s\'...', '---\n"a": 1\n---', '--', '---', '-----', '> --', '- --', '|---|---|', '| -- | :--', '--|--', 'a\n--', 'a\n---', '- - -', '- [ ] ', '...'.slice(1), 'a \\"b\\"', '\\...', 'a \\--',
  ];
  for (const text of SAME) assert.equal(await typed(text), text, JSON.stringify(text));
  for (const [text, want] of [
    ['`a` "b"', '`a` “b”'], ['\\`a "b"', '\\`a “b”'], ['`a\n\n"b"', '`a\n\n“b”'], ['```\na\n```\n"b"', '```\na\n```\n“b”'], ['[a](b "c") "d"', '[a](b "c") “d”'], ['["a"](b)', '[“a”](b)'], ['https://a.b "c"', 'https://a.b “c”'],
    ['<b>"c"', '<b>“c”'], ['a < b "c"', 'a < b “c”'], ['---\na: "b"\n---\n"c"', '---\na: "b"\n---\n“c”'], ['---\n\n"c"', '---\n\n“c”'], ['a <!-- "a" --> "b"', 'a <!-- "a" --> “b”'], ['<code>"</code> "b"', '<code>"</code> “b”'],
    ['- a ` b\n- "c"', '- a ` b\n- “c”'], ['a | ` |\n--- | --- |\nb | "c" |', 'a | ` |\n--- | --- |\nb | “c” |'], ['[^1]: He said "a"', '[^1]: He said “a”'], ['`` ` `` "a"', '`` ` `` “a”'],
  ])
    assert.equal(await typed(text), want, `CONTROL: ${text}`);
  /** In what is there already, and whole. */
  const inside = async (text, sign) => {
    const at = text.indexOf('^');
    const one = await open(text.replace('^', ''));
    one.view.dispatch({ selection: { anchor: at } });
    type(one, sign);
    return one.field.value === text.replace('^', sign);
  };
  for (const text of ['a `b ^ c` d', '```\n^\n```', '[a](b ^)', '<a b=^>c</a>', '<https://a.b/^c>', '---\na: ^\n---\nb', '<!-- ^ -->'])
    for (const sign of ['"', "'", 'x--', 'x...']) assert.equal(await inside(text, sign), true, `${sign} in ${text}`);
  assert.equal(await inside('a ^ b', '"'), false, 'CONTROL');
});

test('Backspace right after gives back what was typed, once, and it stays; then it deletes', async () => {
  for (const [text, back, lang = ''] of [['a "', 'a "'], ['a --', 'a --'], ['a ---', 'a ---'], ['a...', 'a...'], ["it'", "it'"], ["'90", "'90"], ["'n'", "'n'"], ['"a "', '"a "'.replace('"', `«${T}`), 'fr'], ['"', '"', 'fr']]) {
    const one = await open('', { lang });
    type(one, text);
    const signs = one.field.value;
    assert.notEqual(signs, back, text);
    const steps = one.inputs.length;
    press(one, 'Backspace');
    assert.deepEqual([one.field.value, one.inputs.length - steps, one.view.state.selection.main.head], [back, 1, back.length], text);
    undo(one.view);
    assert.equal(one.field.value, signs, `${text}: an undo step of its own`);
  }
  const one = await open('');
  type(one, 'a "');
  press(one, 'Backspace');
  press(one, 'Backspace');
  assert.equal(one.field.value, 'a ');
  type(one, '"');
  assert.equal(one.field.value, 'a "', 'the same sign there again is meant');
  type(one, 'b "');
  assert.equal(one.field.value, 'a "b “', 'and elsewhere it is not');
  const two = await open('');
  type(two, 'a --');
  press(two, 'Backspace');
  type(two, '-');
  assert.equal(two.field.value, 'a ---');
  const three = await open('');
  type(three, 'a "b');
  press(three, 'Backspace');
  assert.equal(three.field.value, 'a “', 'only right after');
  press(three, 'Backspace');
  assert.equal(three.field.value, 'a ', 'CONTROL');
  const four = await open('');
  type(four, "6'");
  press(four, 'Backspace');
  assert.equal(four.field.value, '6', 'a sign that was left is deleted');
});

test('one undo gives the typed sign, and the form hears each letter once', async () => {
  const one = await open('');
  type(one, 'a ---');
  assert.deepEqual(one.inputs, ['a', 'a ', 'a -', 'a –', 'a —']);
  undo(one.view);
  assert.equal(one.field.value, 'a ---');
  type(one, '-');
  assert.equal(one.field.value, 'a ----');
  const two = await open('');
  type(two, 'a "');
  undo(two.view);
  assert.deepEqual([two.field.value, undoDepth(two.view.state)], ['a "', 1]);
  type(two, 'b"');
  assert.equal(two.field.value, 'a "b”');
  const three = await open('');
  type(three, 'a --');
  undo(three.view);
  type(three, '-');
  assert.equal(three.field.value, 'a ---', 'what undo gave back stays too');
  const four = await open('');
  type(four, 'a "b');
  undo(four.view);
  assert.equal(four.field.value, 'a “', 'what is typed after it is a step after it');
});

test('each rule can be turned off or changed, and the page has its own', async () => {
  const all = `"a" 'b' it's -- ... ->`;
  for (const [options, want] of [
    [{}, '“a” ‘b’ it’s – … ->'],
    [{ quotes: false }, `"a" 'b' it’s – … ->`],
    [{ quotes: false, apostrophe: false }, `"a" 'b' it's – … ->`],
    [{ apostrophe: false }, `“a” ‘b’ it's – … ->`],
    [{ dashes: false }, '“a” ‘b’ it’s -- … ->'],
    [{ dashes: ['—', '—'] }, '“a” ‘b’ it’s — … ->'],
    [{ ellipsis: false }, '“a” ‘b’ it’s – ... ->'],
    [{ quotes: ['{{', '}}', '{', '}'] }, '{{a}} {b} it’s – … ->'],
    [{ replace: { '->': '→', '>': '!', '': 'x' } }, '“a” ‘b’ it’s – … →'],
  ])
    assert.equal(await typed(all, { options }), want, JSON.stringify(options));
  assert.equal(await typed('"a" ...', { lang: 'ja', options: { quotes: ['「', '」', '『', '』'], ellipsis: '……' } }), '「a」 ……');
  assert.equal(await typed('(c) `(c)', { options: { replace: { '(c)': '©' } } }), '© `(c)');
  assert.equal(await typed('a -->', { options: { replace: { '->': '→' } } }), 'a -→', 'of two signs that share a letter the later one');
  const one = await open('', { options: { replace: { '->': '→' } } });
  type(one, 'a ->');
  press(one, 'Backspace');
  assert.equal(one.field.value, 'a ->');
});

test('only typing: not a paste, a script, an undo, a composition, a read-only text or several carets', async () => {
  const one = await open('');
  const paste = (text) => one.view.dispatch({ ...one.view.state.replaceSelection(text), userEvent: 'input.paste' });
  paste('"a" --');
  one.host.insert(' "b"');
  assert.equal(one.field.value, '"a" -- "b"');
  type(one, ' ');
  type(one, '"', 'input.type.compose');
  assert.equal(one.field.value, '"a" -- "b" "');
  type(one, ' "');
  assert.equal(one.field.value.at(-1), '“', 'CONTROL');
  one.view.contentDOM.dispatchEvent(new win.CompositionEvent('compositionstart', { bubbles: true }));
  assert.equal(one.view.compositionStarted, true, 'CONTROL');
  type(one, ' "');
  assert.equal(one.field.value.at(-1), '"', 'while one runs');
  one.view.contentDOM.dispatchEvent(new win.CompositionEvent('compositionend', { bubbles: true }));
  one.field.value = '"c" ';
  one.host.selection;
  assert.equal(one.field.value, '"c" ');

  const two = await open('a');
  two.field.readOnly = true;
  await settled();
  assert.equal(two.view.state.readOnly, true);
  const handled = two.view.state.facet(EditorView.inputHandler).some((handler) => handler(two.view, 1, 1, '"', () => assert.fail('nothing is written')));
  assert.equal(handled, false);

  const three = await open('a \nb ', { more: [{ name: 'carets', extensions: () => EditorState.allowMultipleSelections.of(true) }] });
  three.view.dispatch({ selection: EditorSelection.create([EditorSelection.cursor(2), EditorSelection.cursor(5)]) });
  type(three, '"');
  assert.equal(three.field.value, 'a "\nb "');
});

test('a full text keeps the typed sign where the other is longer, and nothing goes past maxlength', async () => {
  const one = await open('', { lang: 'fr' });
  one.field.maxLength = 1;
  await settled();
  type(one, '"a');
  assert.equal(one.field.value, '"');
  press(one, 'Backspace');
  type(one, '"');
  press(one, 'Backspace');
  assert.equal(one.field.value, '', 'nothing to give back');
  const two = await open('');
  two.field.maxLength = 3;
  await settled();
  type(two, 'a --');
  assert.equal(two.field.value, 'a -');
});

test('what the page wrote on the textarea since is kept, and a selection is written over', async () => {
  const one = await open('');
  type(one, 'a -');
  one.field.value = `first\n${one.field.value}`;
  type(one, '-');
  await settled();
  assert.equal(one.field.value, 'first\na –');
  const two = await open('a word');
  two.view.dispatch({ selection: { anchor: 2, head: 6 } });
  type(two, '"');
  assert.equal(two.field.value, 'a “');
});

/** Each sign, and what is typed for it: in these languages each has one reading. */
const BACK = { '–': '--', '—': '---', '…': '...', '“': '"', '”': '"', '„': '"', '‘': "'", '’': "'", '‚': "'" };
const { parser } = markdown({ base: markdownLanguage }).language;

test('any typing: with the signs taken back it is what was typed, and in code, addresses, tags and front matter nothing changed (seeded)', async () => {
  const PARTS = [
    '"', '"', '"', "'", "'", '--', '--', '---', '...', '...', '`', '`', '``', '```', '\n', '\n', '\n\n', ' ', ' ', ' ', ' ', 'word', 'it', 's', '90', '1984', '<b ', '<a href="', '<div>', '</div>', '>', '/>',
    '](', '[', ']', 'https://a.co/', 'www.a.co', '(', ')', '|', '- ', '> ', '# ', '**', '_', '    ', '<!--', '-->', '\\', '[a]: ', '~~~', '|---|\n',
  ];
  /** A link's label is words where it is typed, and an address only by what comes later. */
  const LITERAL = /Code$|CodeText|^URL$|^Autolink$|Tag$|^Attribute|Comment|LinkTitle/;
  let signs = 0;
  let literal = 0;
  let given = 0;
  for (const seed of extendSeeds([1, 2, 3, 4, 5, 6])) {
    let state = seed;
    const next = (n) => (state = (state * 48271) % 2147483647) % n;
    for (let round = 0; round < 12; round++) {
      const one = await open('', { lang: ['en', 'de', 'sv'][next(3)] });
      let text = next(4) === 0 ? '---\ntitle: ' : '';
      const front = text !== '';
      type(one, text);
      for (let step = 0; step < 40; step++) {
        const part = PARTS[next(PARTS.length)];
        for (const each of part) {
          const before = one.field.value;
          type(one, each);
          text += each;
          if (BACK[one.field.value.at(-1)] === undefined || one.field.value === before || next(8) !== 0) continue;
          /** Given back, and then taken again by undo, so the reading goes on. */
          const now = one.field.value;
          press(one, 'Backspace');
          given++;
          assert.notEqual(one.field.value, now.slice(0, -1), `seed ${seed}: given back`);
          assert.equal([...one.field.value].map((sign) => BACK[sign] ?? sign).join(''), text, `seed ${seed}: given back`);
          undo(one.view);
          assert.equal(one.field.value, now);
        }
      }
      const say = `seed ${seed}, round ${round}: ${JSON.stringify(text)} is ${JSON.stringify(one.field.value)}`;
      const changed = [];
      let back = '';
      for (const sign of one.field.value) {
        if (BACK[sign] !== undefined) changed.push([back.length, back.length + BACK[sign].length]);
        back += BACK[sign] ?? sign;
      }
      assert.equal(back, text, say);
      signs += changed.length;
      const ranges = [];
      parser.parse(text).iterate({ enter: ({ name, from, to }) => void (LITERAL.test(name) && ranges.push([name, from, to])) });
      const closed = front ? /^---\n(?:[^\n]*\S[^\n]*\n)*?---(?=\n|$)/.exec(text)?.[0].length : undefined;
      if (closed !== undefined) ranges.push(['front matter', 0, closed]);
      literal += ranges.length;
      for (const [name, from, to] of ranges) for (const [start, end] of changed) assert.equal(end <= from || start >= to, true, `${say}: ${name} at ${from}`);
    }
  }
  assert.equal(signs > 100 && literal > 100 && given > 10, true, `CONTROL: ${signs} signs, ${literal} places, ${given} given back`);
});
