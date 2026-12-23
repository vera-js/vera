/** **A color's arithmetic** (`toRgba`, `toHsva`, `toText`, `fromHex`): known colors, every hex through the channels and back, and what gray and black keep. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromHex, toHsva, toRgba, toText as textOf } from '../packages/components/color-picker/src/color-picker/color.ts';

const hsva = (text, was) => toHsva(fromHex(text), was);
const toText = (color, format) => textOf(toRgba(color), format);

test('known colors in the three formats', () => {
  const rows = [
    ['#ff0000', 'rgb(255 0 0)', /^oklch\(0\.628 0\.2577 29\.23\)$/],
    ['#00ff00', 'rgb(0 255 0)', /^oklch\(0\.8664 0\.2948 142\.5\)$/],
    ['#0000ff', 'rgb(0 0 255)', /^oklch\(0\.452 0\.3132 264\.05\)$/],
    ['#ffffff', 'rgb(255 255 255)', /^oklch\(1 0 0\)$/],
    ['#808080', 'rgb(128 128 128)', /^oklch\(0\.5999 0 0\)$/],
    ['#000000', 'rgb(0 0 0)', /^oklch\(0 0 0\)$/],
  ];
  for (const [hex, rgb, oklch] of rows) {
    assert.deepEqual([toText(hsva(hex), 'hex'), toText(hsva(hex), 'rgb')], [hex, rgb]);
    assert.match(toText(hsva(hex), 'oklch'), oklch, hex);
  }
});

test('alpha is written only where it is not 1, and 0 is kept', () => {
  assert.deepEqual(['hex', 'rgb', 'oklch'].map((format) => toText(hsva('#ff000080'), format)), ['#ff000080', 'rgb(255 0 0 / 0.502)', 'oklch(0.628 0.2577 29.23 / 0.502)']);
  assert.equal(toText(hsva('#f000'), 'hex'), '#ff000000');
  assert.equal(toText({ ...hsva('#f00'), a: 0.9999 }, 'hex'), '#ff0000');
});

test('gray keeps the hue it had, black the saturation too', () => {
  const was = { h: 210, s: 0.7, v: 0.5, a: 1 };
  assert.deepEqual(hsva('#808080', was), { h: 210, s: 0, v: 128 / 255, a: 1 });
  assert.deepEqual(hsva('#000', was), { h: 210, s: 0.7, v: 0, a: 1 });
  assert.equal(hsva('#f00', was).h, 0, 'CONTROL: a color with a hue takes its own');
});

test('a hex goes through the channels and back unchanged (every 5th step of each)', () => {
  let checked = 0;
  for (let r = 0; r < 256; r += 5)
    for (let g = 0; g < 256; g += 5)
      for (let b = 0; b < 256; b += 5) {
        const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
        assert.equal(toText(hsva(hex), 'hex'), hex);
        checked++;
      }
  assert.equal(checked, 52 ** 3);
});

test('a hue of 360 is a hue of 0', () => {
  assert.deepEqual(toRgba({ h: 360, s: 1, v: 1, a: 1 }), toRgba({ h: 0, s: 1, v: 1, a: 1 }));
});

test('only a hex is read here', () => {
  assert.deepEqual(fromHex(' 0f8 '), fromHex('#00ff88'));
  for (const text of ['', '#', '#12', '#12345', '#1234567', '#xyz', 'red', 'rgb(0 0 0)']) assert.equal(fromHex(text), null, text);
});
