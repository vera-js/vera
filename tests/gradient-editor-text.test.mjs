/** **A gradient's text, edited by token** (`read`, `move`, `insert`, `remove`, `setClause`, `setKind`, `drawable`): what is not edited is never rewritten, and what cannot be read is left alone. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { along, around, clause, drawable, insert, isToken, move, positions, read, remove, setClause, setColor, setKind, setPlace, slice, widest } from '../packages/components/gradient-editor/src/gradient-editor/text.ts';

/** Text, stops, hints, the first argument. */
const READ = [
  ['linear-gradient(red, blue)', 2, 0, null],
  ['linear-gradient(to right top, red, blue)', 2, 0, 'to right top'],
  ['linear-gradient(.25turn, red 0%, 30%, blue 100%)', 2, 1, '.25turn'],
  ['linear-gradient(0, red, blue)', 2, 0, '0'],
  ['linear-gradient(calc(10deg * 2), red 10px, blue calc(100% - 10px))', 2, 0, 'calc(10deg * 2)'],
  ['linear-gradient(90deg in oklch longer hue, red 0% 20%, 20% lime, blue)', 3, 0, '90deg in oklch longer hue'],
  ['LINEAR-GRADIENT( To Right , RED , Blue 50% )', 2, 0, 'To Right'],
  ['linear-gradient(/* a, b) */ red, blue /* c */ 50%)', 2, 0, null],
  ['linear-gradient(var(--a, 10%, red), rgb(1 2 3 / 50%) 20%, var(--b) 30%)', 3, 0, null],
  ['radial-gradient(circle closest-side at 20% 30%, red, blue)', 2, 0, 'circle closest-side at 20% 30%'],
  ['radial-gradient(50px 20px, red, blue)', 2, 0, '50px 20px'],
  ['repeating-conic-gradient(from 45deg at 20px 30%, red 0deg 90deg, blue 0.5turn)', 2, 0, 'from 45deg at 20px 30%'],
  ['url("a,b).png"), linear-gradient(oklch(0.7 0.1 20), color(display-p3 1 0 0)) no-repeat, red', 2, 0, null],
];

test('what is read, and that setting every token to itself changes nothing', () => {
  for (const [text, stops, hints, line] of READ) {
    const g = read(text);
    assert.ok(g, text);
    assert.deepEqual([g.items.filter((item) => item.color).length, g.items.filter((item) => !item.color).length, g.line && slice(g, g.line)], [stops, hints, line], text);
    g.items.forEach((item, i) => {
      if (item.color) assert.equal(setColor(g, i, slice(g, item.color)), text);
      item.places.forEach((place, k) => assert.equal(setPlace(g, i, k, slice(g, place)), text));
    });
    for (const key of ['', 'to', 'from', 'at', 'in']) if (clause(g, key) !== null) assert.equal(setClause(g, key, clause(g, key)), text);
    assert.equal(read(setKind(g, g.kind, g.repeating)).items.length, stops + hints, text);
  }
});

test('what is no gradient that can be read is null', () => {
  for (const text of ['', 'red', 'linear-gradient(red)', 'linear-gradient(red, blue,)', 'linear-gradient(red, blue', 'linear-gradient(red, 10%)', 'linear-gradient(red, 10%, 20%, blue)', 'linear-gradient(red blue, lime)', 'linear-gradient(red 1% 2% 3%, lime)', 'linear-gradient(red, /* blue)', "url('linear-gradient(red, blue)')"])
    assert.equal(read(text), null, text);
});

test('an edit of one token leaves every other as it was', () => {
  const text = 'url(a.png), linear-gradient( To Right Top in oklch,RED,  var(--x, 1, 2) 20px /* c */,35%,rgb(1 2 3) ) no-repeat';
  const g = read(text);
  assert.equal(setColor(g, 0, '#123456'), text.replace('RED', '#123456'));
  assert.equal(setPlace(g, 3, 0, '90%'), text.replace('rgb(1 2 3)', 'rgb(1 2 3) 90%'));
  assert.deepEqual(move(g, 2, 0, 0.4), { text: text.replace('35%', '40%'), index: 2 });
  assert.equal(move(g, 1, 0, 0.4), null, 'a length is not moved');
  assert.equal(setPlace(read('linear-gradient(var(--a), red, blue)'), 0, 0, '10%'), null, 'a var() alone is locked');
});

test('positions: the missing are spaced, none is before the one that comes first, and a length is not known', () => {
  const at = (text) => positions(read(text)).map((each) => each.map((value) => (value === null ? null : Number(value.toFixed(3)))));
  assert.deepEqual(at('linear-gradient(red, lime, blue)'), [[0], [0.5], [1]]);
  assert.deepEqual(at('linear-gradient(red 20%, lime, aqua, blue 80%)'), [[0.2], [0.4], [0.6], [0.8]]);
  assert.deepEqual(at('linear-gradient(red 50%, lime 20%, blue)'), [[0.5], [0.5], [1]]);
  assert.deepEqual(at('linear-gradient(red 10px, lime, blue)'), [[null], [null], [1]]);
  assert.deepEqual(at('conic-gradient(red 90deg 0.5turn, lime 100%)'), [[0.25, 0.5], [1]]);
  assert.deepEqual(at('linear-gradient(red 90deg, lime)'), [[null], [1]], 'CONTROL: an angle is a place only in a conic');
});

test('a stop that passes another changes places with it, hints stay between, and the unit is kept', () => {
  const g = read('linear-gradient(red 0%, 10%, lime 50%, blue 100%)');
  assert.deepEqual(move(g, 0, 0, 0.6), { text: 'linear-gradient(lime 50%, 10%, red 60%, blue 100%)', index: 2 });
  assert.deepEqual(move(g, 3, 0, 0.2), { text: 'linear-gradient(red 0%, 10%, blue 20%, lime 50%)', index: 2 });
  assert.deepEqual(move(g, 0, 0, 0.5), { text: 'linear-gradient(red 50%, 10%, lime 50%, blue 100%)', index: 0 }, 'on it is not past it');
  assert.deepEqual(move(read('linear-gradient(red, lime, blue)'), 0, 0, 0.7), { text: 'linear-gradient(lime 50%, red 70%, blue 100%)', index: 1 }, 'the spaced ones are written');
  assert.deepEqual(move(read('conic-gradient(red 0deg, blue .5turn)'), 1, 0, 0.75), { text: 'conic-gradient(red 0deg, blue 0.75turn)', index: 1 });
});

test('a stop comes and goes, and no other moves', () => {
  const g = read('linear-gradient(90deg, red, lime, blue)');
  assert.deepEqual(insert(g, 0.25, '#111'), { text: 'linear-gradient(90deg, red, #111 25%, lime 50%, blue)', index: 1 });
  assert.deepEqual(insert(g, 1, '#111'), { text: 'linear-gradient(90deg, red 0%, lime 50%, blue 100%, #111 100%)', index: 3 });
  assert.deepEqual(insert(read('linear-gradient(red 20%, blue)'), 0.1, '#111'), { text: 'linear-gradient(#111 10%, red 20%, blue)', index: 0 });
  assert.equal(remove(g, 0), 'linear-gradient(90deg, lime 50%, blue)');
  assert.equal(remove(read('linear-gradient(red, lime, blue)'), 0), 'linear-gradient(lime 50%, blue)');
  assert.equal(remove(g, 2), 'linear-gradient(90deg, red, lime 50%)');
  assert.equal(remove(read('linear-gradient(red, 20%, lime, blue)'), 0), 'linear-gradient(lime 60%, blue)', 'its hint goes with it');
  assert.equal(remove(read('linear-gradient(red, 20%, blue)'), 1), 'linear-gradient(red, blue)', 'a hint alone');
  assert.equal(remove(read('linear-gradient(red,  20%,lime,blue)'), 0), 'linear-gradient(lime 60%,blue)', 'whatever the spaces are');
  assert.equal(remove(read('linear-gradient(90deg,red,  20%,lime,blue)'), 1), 'linear-gradient(90deg,red,lime 60%,blue)');
  assert.equal(remove(read('linear-gradient(red, 20%  ,lime,   40%,blue)'), 2), 'linear-gradient(red,blue)', 'the hints on both its sides');
  assert.equal(remove(read('linear-gradient(red, 20%, blue)'), 0), null, 'the last two stay');
});

test('the colors around a place, and the widest stretch', () => {
  const g = read('linear-gradient(red 20%, lime 40%, blue)');
  assert.deepEqual(around(g, 0.3).map((each) => (typeof each === 'number' ? Number(each.toFixed(3)) : each)), ['red', 'lime', 0.5]);
  assert.deepEqual([around(g, 0.1), around(g, 1)], [['red', 'red', 0], ['blue', 'blue', 0]]);
  assert.equal(widest(g), 0.7);
});

test('the first argument by its parts', () => {
  const set = (text, key, value) => setClause(read(text), key, value);
  assert.equal(set('linear-gradient(red, blue)', '', '45deg'), 'linear-gradient(45deg, red, blue)');
  assert.equal(set('linear-gradient(to top in oklch, red, blue)', '', '45deg'), 'linear-gradient(45deg in oklch, red, blue)');
  assert.equal(set('linear-gradient(to top, red, blue)', 'to', ''), 'linear-gradient(red, blue)');
  assert.equal(set('linear-gradient(to top in oklch, red, blue)', 'in', ''), 'linear-gradient(to top, red, blue)');
  assert.equal(set('linear-gradient(in oklch to top, red, blue)', 'in', ''), 'linear-gradient(to top, red, blue)');
  assert.equal(set('linear-gradient(to top, red, blue)', 'in', 'in lab'), 'linear-gradient(to top in lab, red, blue)');
  assert.equal(set('conic-gradient(from 1deg in lab, red, blue)', 'at', 'at 1% 2%'), 'conic-gradient(from 1deg at 1% 2% in lab, red, blue)');
  assert.equal(set('radial-gradient(in lab, red, blue)', 'at', 'at 1% 2%'), 'radial-gradient(at 1% 2% in lab, red, blue)');
  assert.equal(set('linear-gradient(red, blue)', 'in', ''), 'linear-gradient(red, blue)', 'nothing to take off');
  assert.equal(set('linear-gradient(in oklch 45deg, red, blue)', 'in', 'in lab'), 'linear-gradient(in lab 45deg, red, blue)');
  assert.equal(set('linear-gradient(in oklch longer hue 45deg, red, blue)', 'in', ''), 'linear-gradient(45deg, red, blue)');
  assert.equal(set('radial-gradient(in oklch circle at 1% 2%, red, blue)', 'at', 'at 3% 4%'), 'radial-gradient(in oklch circle at 3% 4%, red, blue)');
  assert.deepEqual([clause(read('radial-gradient(in oklch circle, red, blue)'), 'in'), clause(read('radial-gradient(in oklch circle, red, blue)'), '')], ['in oklch', 'circle']);
});

test('another kind keeps the stops and what it has a word for', () => {
  const to = (text, kind, repeating = false) => setKind(read(text), kind, repeating);
  assert.equal(to('linear-gradient(to top in lab, red 10px, blue)', 'radial'), 'radial-gradient(in lab, red 10px, blue)');
  assert.equal(to('radial-gradient(circle at 1% 2%, red, blue)', 'conic', true), 'repeating-conic-gradient(at 1% 2%, red, blue)');
  assert.equal(to('conic-gradient(from 5deg at 1% 2%, red 90deg, blue 360deg)', 'linear'), 'linear-gradient(red 25%, blue 100%)');
  assert.equal(to('a-b, Linear-Gradient(45deg, red, blue)', 'linear', true), 'a-b, repeating-linear-gradient(45deg, red, blue)');
});

test('the bar is straight, with the same stops and the same space', () => {
  assert.equal(along(read('conic-gradient(from 5deg in oklch longer hue, red 90deg, 30%, blue)')), 'linear-gradient(to right in oklch longer hue, red 25%, 30%, blue)');
  assert.equal(along(read('repeating-linear-gradient(45deg, red, blue 20px)')), 'repeating-linear-gradient(to right, red, blue 20px)');
});

test('only gradients and colors are drawn', () => {
  for (const [text] of READ.slice(0, 8)) assert.equal(drawable(text), true, `CONTROL: ${text}`);
  for (const inside of ['url(a)', 'URL(a)', 'u\\72l(a)', 'ur\\6c (a)', 'var(--a)', 'image-set("a" 1x)', 'src("a")', 'env(a)', 'attr(a)', '-webkit-image-set(url(a) 1x)', 'cross-fade(url(a), red)', 'é(1)', '1*url(a)', '/**/url(a)'])
    assert.equal(drawable(`linear-gradient(red, blue), ${inside}`), false, inside);
});

test('a stop in the middle of a band parts it, and neither edge moves', () => {
  assert.deepEqual(insert(read('linear-gradient(lime 0%, red 20% 80%, blue 100%)'), 0.5, '#111'), { text: 'linear-gradient(lime 0%, red 20%, #111 50%, red 80%, blue 100%)', index: 2 });
  assert.deepEqual(insert(read('linear-gradient(lime 0%, 20% 80% red, blue 100%)'), 0.5, '#111'), { text: 'linear-gradient(lime 0%, red 20%, #111 50%, red 80%, blue 100%)', index: 2 });
  assert.equal(insert(read('linear-gradient(lime 0%, red 20% 80%, blue 100%)'), 0.9, '#111').text, 'linear-gradient(lime 0%, red 20% 80%, #111 90%, blue 100%)', 'CONTROL: after it');
});

test('a single token is one, and nothing else is', () => {
  for (const text of ['10%', 'calc(1px + 2%)', 'var(--a, 1, 2)']) assert.equal(isToken(text), true, text);
  for (const text of ['', '10%, blue', '10% 20%', '10%)', '/* a */', 'calc(1px']) assert.equal(isToken(text), false, text);
});

test('a color as a native input holds it and its opacity, and the two written back as one (opaque, withAlpha; with no canvas, as in a server)', async () => {
  const { opaque, withAlpha } = await import('../packages/components/gradient-editor/src/gradient-editor/color.ts');
  const none = () => null;
  assert.deepEqual(opaque(none, '#FF000080'), { hex: '#ff0000', alpha: 128 / 255 }, 'eight digits are read with no canvas');
  assert.deepEqual(opaque(none, '#00ff00'), { hex: '#00ff00', alpha: 1 }, 'CONTROL: six digits are whole');
  assert.equal(opaque(none, 'oklch(0.7 0.1 20)'), null, 'with no canvas, nothing else is known');
  assert.equal(opaque(none, 'var(--a)'), null);
  assert.equal(withAlpha('#ff0000', 0.25), '#ff000040');
  assert.equal(withAlpha('#ff0000', 1), '#ff0000', 'whole: six digits');
  assert.equal(withAlpha('#ff0000', 0), '#ff000000');
  assert.equal(withAlpha('#ff0000', -1), '#ff000000', 'below nothing is nothing');
  /** Each opacity a whole percent comes back as itself, through two digits. */
  for (let percent = 0; percent <= 100; percent++) {
    const back = opaque(none, withAlpha('#123456', percent / 100));
    assert.equal(Math.round((back?.alpha ?? -1) * 100), percent, `${percent}%`);
  }
});
