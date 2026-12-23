/**
 * **Suggested changes in the two CodeMirror editors, in jsdom, from source**: what the textarea holds before and after one is accepted, what undo brings
 * back, a list and a whole text made from an older one, and what the page is told. Pointers and the look are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

const at = (path) => new URL(path, import.meta.url).href;
const SOURCES = {
  '@verajs/components-utils': at('../packages/components-utils/src/index.ts'),
  '@verajs/field-editor': at('../packages/field-editor/src/index.ts'),
  '@verajs/field-editor/marks': at('../packages/field-editor/src/marks.ts'),
  '@verajs/field-editor/suggestions': at('../packages/field-editor/src/suggestions.ts'),
  '@verajs/shared-utils': at('../packages/shared-utils/src/index.ts'),
};
registerHooks({
  resolve: (specifier, context, next) =>
    next(SOURCES[specifier] ?? (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier), context),
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** The key CodeMirror reads as Mod here. */
const MOD = /Mac/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true };
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { redo, undo } = await import('@codemirror/commands');
const { runScopeHandlers } = await import('@codemirror/view');
const { createFieldEditor } = await import(at('../packages/field-editor/src/index.ts'));

const mulberry32 = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

for (const name of ['code-editor', 'markdown-editor']) {
  const { marks, setMarks } = await import(at(`../packages/components/${name}/src/marks/marks.ts`));
  const { acceptSuggestion, goToSuggestion, propose, refuseSuggestion, setSuggestions, suggestions, suggestionsOf } = await import(
    at(`../packages/components/${name}/src/suggestions/suggestions.ts`)
  );

  const open = (text, { extensions = suggestions(), ...attributes } = {}) => {
    document.body.innerHTML = '<div id="host"><textarea></textarea></div>';
    const host = document.querySelector('#host');
    const field = document.querySelector('textarea');
    Object.assign(field, attributes, { value: text });
    const no = () => false;
    const live = createFieldEditor({ field, label: 'Text', language: [], onKeyDown: no, onPaste: no, onDrop: no, onMove: () => {}, extensions });
    live.view.dom.setAttribute('data-vera-part', 'editor');
    field.after(live.view.dom);
    const heard = [];
    host.addEventListener('input', () => heard.push('input'));
    host.addEventListener('beforesuggestion', ({ detail }) => heard.push(`${detail.accept ? 'accept' : 'refuse'}? ${detail.suggestions.map(({ id }) => id)}`));
    host.addEventListener('suggestionschange', ({ detail: { left, ...told } }) =>
      heard.push(`${Object.entries(told).filter(([, ids]) => ids.length > 0).map(([what, ids]) => `${what} ${ids}`).join(' ')}, ${left} left: ${field.value}`));
    return { host, field, live, heard };
  };
  const suggest = (id, from, to, insert, more = {}) => ({ id, from, to, insert, ...more });
  const shown = (host) => suggestionsOf(host).map(({ id, from, to, insert }) => [id, host.querySelector('textarea').value.slice(from, to), insert]);
  const type = ({ view }, from, insert, to = from) => view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: 'input.type' });
  const parts = (host, part) => [...host.querySelectorAll(`[data-vera-part="suggestion-${part}"]`)].map((each) => each.textContent);
  const note = (host) => host.querySelector('[data-vera-part="suggestion-note"]');
  const press = (live, key, more = {}) => runScopeHandlers(live.view, new KeyboardEvent('keydown', { key, ...more }), 'editor');

  test(`${name}: a suggestion is drawn and not in the value; accepted, it is written, the page hears one input, and undo brings text and suggestion back`, () => {
    const { host, field, live, heard } = open('one two three');
    assert.equal(setSuggestions(host, [suggest('b', 8, 13, ''), suggest('a', 4, 7, 'too'), suggest('c', 0, 0, 'so ')]), true);
    assert.deepEqual([field.value, live.state.text, heard], ['one two three', 'one two three', []]);
    assert.deepEqual([parts(host, 'removed'), parts(host, 'added')], [['two', 'three'], ['so ', 'too']]);
    assert.deepEqual(shown(host), [['c', '', 'so '], ['a', 'two', 'too'], ['b', 'three', '']], 'in the order of the text');
    assert.equal(acceptSuggestion(host, 'a'), true);
    assert.deepEqual(heard.splice(0), ['accept? a', 'input', 'accepted a, 2 left: one too three']);
    assert.deepEqual([parts(host, 'removed'), parts(host, 'added')], [['three'], ['so ']]);
    undo(live.view);
    assert.deepEqual([field.value, heard.splice(0)], ['one two three', ['input', 'back a, 3 left: one two three']]);
    redo(live.view);
    assert.deepEqual([field.value, heard.splice(0)], ['one too three', ['input', 'accepted a, 2 left: one too three']]);
    undo(live.view);
    assert.equal(suggestionsOf(host).length, 3);
    assert.equal(acceptSuggestion(host, 'none'), false, 'CONTROL');
  });

  test(`${name}: all are accepted in one undo step and one input, those that touch too`, () => {
    const { host, field, live, heard } = open('one two');
    type(live, 7, '!');
    setSuggestions(host, [suggest('1', 0, 3, 'ONE'), suggest('2', 3, 3, ','), suggest('3', 3, 4, ' - '), suggest('4', 8, 8, '\nend')]);
    heard.length = 0;
    assert.equal(acceptSuggestion(host), true);
    assert.deepEqual(heard, ['accept? 1,2,3,4', 'input', 'accepted 1,2,3,4, 0 left: ONE, - two!\nend']);
    assert.equal(acceptSuggestion(host), false, 'none is left');
    type(live, field.value.length, '?');
    undo(live.view);
    assert.equal(field.value, 'ONE, - two!\nend', 'what is typed beside it at once is a step of its own');
    undo(live.view);
    assert.deepEqual([field.value, suggestionsOf(host).length], ['one two!', 4]);
    undo(live.view);
    assert.equal(field.value, 'one two', 'CONTROL: the typing before it is a step of its own');
  });

  test(`${name}: one follows the text, what is typed at its edges is outside, and a letter in its words takes it away until undo`, () => {
    const { host, field, live, heard } = open('one two three');
    setSuggestions(host, [suggest('a', 4, 7, 'too')]);
    type(live, 0, 'zero ');
    type(live, 9, '<');
    type(live, 13, '>');
    assert.deepEqual([field.value, shown(host)], ['zero one <two> three', [['a', 'two', 'too']]]);
    heard.length = 0;
    type(live, 11, '-');
    assert.deepEqual([shown(host), heard.splice(0)], [[], ['input', 'gone a, 0 left: zero one <t-wo> three']]);
    undo(live.view);
    assert.deepEqual([shown(host), heard.splice(0)], [[['a', 'two', 'too']], ['input', 'back a, 1 left: zero one <two> three']]);
    type(live, 9, '', 11);
    assert.deepEqual(shown(host), [], 'a part taken out');
  });

  test(`${name}: a place where something would come follows too: what is typed there is after it, and before one that starts a new line`, () => {
    const { host, field, live } = open('one\ntwo');
    setSuggestions(host, [suggest('a', 4, 4, 'more\n'), suggest('b', 7, 7, '\nthree')]);
    type(live, 4, 'T');
    type(live, 8, '!');
    acceptSuggestion(host);
    assert.equal(field.value, 'one\nmore\nTtwo!\nthree');
    undo(live.view);
    type(live, 2, '', 6);
    assert.deepEqual(shown(host).map(([id]) => id), ['b'], 'the text around the place was taken out');
  });

  test(`${name}: undo brings none back into a list the page has given since (CONTROL: it does into the same one)`, () => {
    for (const given of [false, true]) {
      const { host, field, live } = open('one two three');
      setSuggestions(host, [suggest('a', 0, 3, '1'), suggest('b', 4, 7, '2')]);
      acceptSuggestion(host, 'a');
      if (given) setSuggestions(host, [suggest('n', 6, 11, '3')]);
      undo(live.view);
      assert.deepEqual([field.value, shown(host).map(([id]) => id)], ['one two three', given ? ['n'] : ['a', 'b']]);
      redo(live.view);
      assert.deepEqual([field.value, shown(host).map(([id]) => id)], ['1 two three', given ? ['n'] : ['b']]);
    }
  });

  test(`${name}: a list made from an older text is moved past what was written since; changed words, words another has, and places outside are left out`, () => {
    const { host, live, field } = open('one two three');
    const read = field.value;
    type(live, 0, 'zero ');
    type(live, 10, '-');
    setSuggestions(host, [suggest('1', 0, 3, '1'), suggest('2', 4, 7, '2'), suggest('3', 8, 13, '3')], { from: read });
    assert.deepEqual(shown(host), [['1', 'one', '1'], ['3', 'three', '3']]);
    setSuggestions(host, [suggest('1', 0, 8, 'a'), suggest('2', 5, 8, 'b'), suggest('3', 3, 3, 'c'), suggest('4', 8, 8, 'd'), suggest('4', 14, 19, 'e'), suggest('5', 9, 10, field.value[9]), suggest('6', 90, 99, 'f')]);
    assert.deepEqual(shown(host).map(([id]) => id), ['1', '4', '6'], 'the first of two over the same words, and none that changes nothing');
  });

  test(`${name}: refused, one goes and the text stays; with no id all do`, () => {
    const { host, field, heard } = open('one two three');
    setSuggestions(host, [suggest('a', 0, 3, '1'), suggest('b', 4, 7, '2'), suggest('c', 8, 13, '3')]);
    assert.deepEqual([refuseSuggestion(host, 'b'), refuseSuggestion(host, 'b')], [true, false]);
    assert.deepEqual(shown(host).map(([id]) => id), ['a', 'c']);
    assert.equal(refuseSuggestion(host), true);
    assert.deepEqual([field.value, shown(host), parts(host, 'added')], ['one two three', [], []]);
    assert.deepEqual(heard, ['refuse? b', 'refused b, 2 left: one two three', 'refuse? a,c', 'refused a,c, 0 left: one two three']);
  });

  test(`${name}: a page that cancels keeps text and suggestion, and one that writes as it hears is not written over`, () => {
    const { host, field, live } = open('one two');
    setSuggestions(host, [suggest('a', 0, 3, '1'), suggest('b', 4, 7, '2')]);
    const cancel = (event) => event.preventDefault();
    host.addEventListener('beforesuggestion', cancel);
    assert.deepEqual([acceptSuggestion(host), refuseSuggestion(host, 'a'), field.value, shown(host).length], [false, false, 'one two', 2]);
    host.removeEventListener('beforesuggestion', cancel);
    host.addEventListener('beforesuggestion', () => type(live, 1, '-'), { once: true });
    assert.deepEqual([acceptSuggestion(host), field.value, shown(host)], [true, 'o-ne 2', []]);
  });

  test(`${name}: nothing is written in a read-only text or over the maxlength, and the suggestion stays`, () => {
    const locked = open('one', { readOnly: true });
    setSuggestions(locked.host, [suggest('a', 0, 3, '1')]);
    assert.deepEqual([acceptSuggestion(locked.host), locked.field.value, shown(locked.host).length, locked.heard], [false, 'one', 1, []]);
    goToSuggestion(locked.host, 'a');
    assert.equal(note(locked.host).querySelector('button'), null);
    const limited = open('one', { maxLength: 5 });
    setSuggestions(limited.host, [suggest('a', 3, 3, ' two'), suggest('b', 0, 3, '1')]);
    assert.deepEqual([acceptSuggestion(limited.host, 'a'), limited.field.value, shown(limited.host).length], [false, 'one', 2]);
    assert.deepEqual([acceptSuggestion(limited.host), limited.field.value], [true, '1 two'], 'CONTROL: together they fit');
  });

  test(`${name}: markup in a suggestion is text, and its spaces and line breaks are there`, () => {
    const { host } = open('one\n\ntwo');
    const markup = '<img src=x onerror=alert(1)>\n  <b>two</b> ';
    setSuggestions(host, [suggest('a', 5, 8, markup, { by: '<i>Ann</i>', note: '<b>Why</b>' }), suggest('b', 3, 4, ''), suggest('c', 0, 0, '\n')]);
    assert.deepEqual(parts(host, 'added'), ['\n', markup]);
    assert.equal(host.querySelectorAll('[data-vera-part="suggestion-added"] *').length, 0);
    assert.equal(host.querySelectorAll('[data-break]').length, 2, 'a line break alone has a sign, put in or taken out');
    goToSuggestion(host, 'a');
    assert.deepEqual([...note(host).querySelectorAll('p')].map((each) => each.textContent), ['<i>Ann</i>', '<b>Why</b>']);
  });

  test(`${name}: F7 goes from one to the next and around, places with no words too, and says what each does`, () => {
    const { host, live } = open('one two three', { extensions: suggestions({ words: { added: 'neu' } }) });
    assert.deepEqual([press(live, 'F7'), press(live, 'F7', { shiftKey: true }), press(live, '.', MOD), press(live, 'Escape')], [false, false, false, false], 'CONTROL: none');
    setSuggestions(host, [suggest('a', 0, 3, '1', { by: 'Ann', note: 'Shorter' }), suggest('b', 7, 7, ' and'), suggest('c', 8, 13, '')]);
    const seen = [];
    for (const shiftKey of [false, false, false, false, true, true]) {
      assert.equal(press(live, 'F7', { shiftKey }), true);
      const { from, to } = live.state;
      seen.push([from, to, host.querySelector('.cm-announced').textContent, note(host) !== null]);
    }
    const [a, b, c] = [[0, 3, 'removed one, neu 1. Ann. Shorter', true], [7, 7, 'neu  and', true], [8, 13, 'removed three', true]];
    assert.deepEqual(seen, [a, b, c, a, c, b]);
  });

  test(`${name}: Mod with the period goes to the note's buttons, one press accepts, the other refuses, and Escape closes it`, () => {
    const { host, field, live } = open('one two');
    setSuggestions(host, [suggest('a', 0, 3, '1'), suggest('b', 4, 7, '2')]);
    live.view.focus();
    live.view.dispatch({ selection: { anchor: 1 } });
    assert.equal(press(live, '.', MOD), true);
    assert.equal(document.activeElement.textContent, 'Accept');
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(event);
    assert.deepEqual([event.defaultPrevented, note(host), live.view.hasFocus], [true, null, true]);
    press(live, '.', MOD);
    document.activeElement.click();
    assert.deepEqual([field.value, note(host), live.view.hasFocus], ['1 two', null, true]);
    goToSuggestion(host, 'b');
    [...note(host).querySelectorAll('button')].find((each) => each.textContent === 'Refuse').click();
    assert.deepEqual([field.value, shown(host), goToSuggestion(host, 'b')], ['1 two', [], false]);
  });

  test(`${name}: marks and suggestions in one editor each have their own note`, () => {
    const { host, live } = open('one two', { extensions: [marks(), suggestions()] });
    setMarks(host, 'a', [{ id: '1', from: 0, to: 3, kind: 'comment', note: 'Mark' }]);
    setSuggestions(host, [suggest('b', 4, 7, '2')]);
    press(live, 'F8');
    assert.deepEqual([host.querySelector('[data-vera-part="mark-note"]')?.textContent, note(host)], ['Mark', null]);
    press(live, 'F7');
    assert.deepEqual([host.querySelector('[data-vera-part="mark-note"]'), note(host)?.textContent], [null, 'AcceptRefuse']);
  });

  test(`${name}: a whole text is cut into what a person would call one change: words, capitals of a word, signs around words`, () => {
    for (const [text, proposed, expected] of [
      ['one two', 'one too', [['two', 'too']]],
      ['say hello', 'say HELLO', [['hello', 'HELLO']]],
      ['say hello you', 'say HELLO YOU', [['hello you', 'HELLO YOU']]],
      ['the cat is on the mat', 'The cat is on the rug', [['the', 'The'], ['mat', 'rug']]],
      ['a long run of words that is bold', 'a **long run of words that is** bold', [['long run of words that is', '**long run of words that is**']]],
      ['a\nb\nc', 'a\nx\nb\nc\nd', [['', 'x\n'], ['', '\nd']]],
      ['ok 😀', 'ok 😁', [['😀', '😁']]],
      ['今日は天気がいい', '今日は元気がいい', [['天', '元']]],
      ['same', 'same', []],
    ]) {
      const { host, field } = open(text);
      assert.equal(propose(host, proposed, { by: 'Ann', note: 'Why' }), true);
      assert.deepEqual(shown(host).map(([, ...what]) => what), expected);
      assert.ok(suggestionsOf(host).every(({ by, note: why }) => by === 'Ann' && why === 'Why'));
      assert.equal(acceptSuggestion(host), expected.length > 0);
      assert.equal(field.value, proposed);
    }
  });

  test(`${name}: a text made from an older one leaves the person's lines alone, and what both wrote is no suggestion`, () => {
    const base = 'one\ntwo\nthree\nfour\nfive';
    const { host, field, live } = open(base);
    type(live, 3, '!');
    type(live, 14, ' 3');
    assert.equal(field.value, 'one!\ntwo\nthree 3\nfour\nfive');
    propose(host, 'one?\nTWO\nthree 3\nfour 4\nfive', { from: base });
    assert.deepEqual(shown(host).map(([, ...what]) => what), [['two', 'TWO'], ['', ' 4']]);
    acceptSuggestion(host);
    assert.equal(field.value, 'one!\nTWO\nthree 3\nfour 4\nfive');
  });

  test(`${name}: fuzz: all accepted is exactly the proposed text, one undo is the text before, and lines typed elsewhere stay`, () => {
    let several = 0;
    let runs = 0;
    for (const seed of extendSeeds([1, 7, 42, 1234])) {
      const random = mulberry32(seed);
      const pick = (list) => list[Math.floor(random() * list.length)];
      const lineOf = () => Array.from({ length: Math.floor(random() * 5) }, () => pick(['one', 'two', 'Three', 'x', '**bold**', '  ', '😀', 'été', '-', '天気'])).join(pick([' ', ' ', '']));
      const changed = (line) => pick([() => line.toUpperCase(), () => `**${line}**`, () => lineOf(), () => `${line}s`, () => line.slice(1), () => line.replace('o', '0'), () => `${lineOf()} ${line}`])();
      const edited = (lines) => lines.flatMap((line) => (random() < 0.6 ? [line] : pick([[], [changed(line)], [lineOf(), line], [line, lineOf()]])));
      for (let i = 0; i < 40; i++) {
        runs++;
        const [before, after] = [0, 1].map(() => Array.from({ length: Math.floor(random() * 6) }, lineOf));
        const [top, end] = [edited(before), edited(after)];
        /** Lines nothing else has are around the person's, so no change of the one is a change beside the other. */
        const text = (own, first, last) => [...first, '<<<', own, '>>>', ...last].join('\n');
        const base = text('mine', before, after);
        const { host, field, live } = open(base);
        propose(host, text('mine', top, end));
        if (suggestionsOf(host).length > 1) several++;
        const any = suggestionsOf(host).length > 0;
        assert.equal(field.value, base);
        assert.equal(acceptSuggestion(host), any, `${seed}/${i}`);
        assert.equal(field.value, text('mine', top, end), `${seed}/${i}`);
        if (any) undo(live.view);
        assert.equal(field.value, base, `${seed}/${i}: undone`);
        /** Typed before the text came, and after. */
        const where = base.indexOf('<<<\nmine') + 6;
        type(live, where, '-');
        propose(host, text('mine', top, end), { from: base });
        type(live, where + 1, '+');
        acceptSuggestion(host);
        assert.equal(field.value, text('mi-+ne', top, end), `${seed}/${i}: typed beside`);
        live.release();
      }
    }
    assert.ok(several > runs / 4, `CONTROL: ${several} of ${runs} had several`);
  });

  test(`${name}: with no plugin, before the live editor and after it nothing is there`, () => {
    const { host, live } = open('one', { extensions: [] });
    const none = () => [setSuggestions(host, []), propose(host, 'x'), suggestionsOf(host), acceptSuggestion(host), refuseSuggestion(host), goToSuggestion(host, 'a')];
    assert.deepEqual(none(), [false, false, [], false, false, false]);
    live.release();
    assert.deepEqual(none(), [false, false, [], false, false, false]);
  });

  test(`${name}: a list an assistant wrote: no \`insert\` takes the words out, a fraction is cut, and what is no number is left out`, () => {
    const { host, field } = open('one two');
    setSuggestions(host, [{ id: '1', from: 0.5, to: 4.5 }, { id: '2', from: NaN, to: 5, insert: 'x' }, { id: '3', from: 5, to: undefined, insert: 'x' }, { id: '4', from: 4, to: 7, insert: null }]);
    assert.deepEqual(suggestionsOf(host).map(({ id, from, to, insert }) => [id, from, to, insert]), [['1', 0, 4, ''], ['4', 4, 7, '']]);
    assert.equal(acceptSuggestion(host, '1'), true);
    assert.equal(field.value, 'two');
  });
}
