/**
 * **Whose a value is, `./kinetics`' or `./keyframes`' or the CSS path's, and that each asks with one read of its keyframes.**
 * Every element of a page that wires either is asked at its start, so a second read of the text is paid by every plain
 * reveal: with kinetics wired it added 15.9% to a start (the shipped bundles in Node, on stand-ins for the DOM, counted 2026-12-23).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './dist.mjs';

const { kinetics } = await load('motion/kinetics');
const { keyframes } = await load('motion/keyframes');

/** The seam `connectors` leave for the host, wired in this order into a kernel's stand-in. */
const seamOf = (...connectors) => {
  const held = new Map();
  const seams = { _$seams$: true, directive() {}, report() {}, contribute: (name, value) => held.set(name, value), seam: (name) => held.get(name) };
  for (const connect of connectors) connect(seams);
  return held.get('motion-kinetics');
};
const SEAMS = { kinetics: seamOf(kinetics), keyframes: seamOf(keyframes), both: seamOf(keyframes, kinetics), 'both, kinetics first': seamOf(kinetics, keyframes) };

/** keyframes, whether kinetics takes it played, whether `./keyframes` does, and whether kinetics takes it as a scrub. */
const ROWS = [
  ['no list', "{ opacity: '0, 1' }", false, false, false],
  ['two keys of two stops', "{ opacity: '0, 1', translate-y: '20px, 0px' }", false, false, false],
  ['two keys of one property, two stops each', "{ translate-y: '20px, 0px', scale: '0.9, 1' }", false, false, false],
  ['a comma of its own in each stop', "{ transform: 'translate(1px, 2px), none' }", false, false, false],
  ['three stops with a curve', "{ opacity: '0, 0.2, 1' }", false, false, false],
  ['three positioned stops with a curve', "{ opacity: '0% 0, 20% 0.5, 100% 1' }", false, false, false],
  ['three that end where they began', "{ translate-y: '0, -20, 0' }", true, true, false],
  ['three colors', "{ background-color: 'red, green, blue' }", true, true, false],
  ['one property, one key of three stops', "{ translate-y: '20, 5, 0', scale: '0.9, 1' }", true, true, false],
  ['one property, one curve', "{ translate-y: '20, 10, 0', scale: '0, 0.5, 1' }", false, false, false],
  ['one property, two curves', "{ translate-y: '20, 5, 0', scale: '0, 0.5, 1' }", true, true, false],
  ['a list after a plain key', "{ opacity: '0, 1', rotate: '0, 9, 0' }", true, true, false],
  ['shadow', "{ shadow: '0 0 0 red, 0 0 9px red' }", true, false, true],
  ['path', "{ path: 'M0 0, M1 1' }", true, false, true],
  ['a band', "{ opacity: '0, 1; [0-500]: 1, 1' }", true, false, true],
  ['frames', "{ opacity: { frames: '0, 1' } }", true, false, true],
  ['a list, then a band', "{ translate-y: '0, -20, 0', opacity: '0, 1; [0-500]: 1, 1' }", true, false, true],
  ['a band, then a list', "{ opacity: '0, 1; [0-500]: 1, 1', translate-y: '0, -20, 0' }", true, false, true],
  ['text-shadow and clip-path are CSS', "{ text-shadow: 'none, 0 0 9px red', clip-path: 'inset(0), inset(1px)' }", false, false, false],
  ['a key twice', "{ opacity: '0, 1, 0', opacity: '0, 1' }", false, false, false],
  ['an empty map', '{}', false, false, false],
];
const asked = (seam, rest, need, kind) => SEAMS[seam].takes(rest, need, kind);

test('each value goes where it did, played and scrubbed, whichever is wired and in either order', () => {
  for (const [name, text, played, listed, scrubbed] of ROWS) {
    const parsed = { play: '1', keyframes: text };
    assert.equal(asked('kinetics', parsed, undefined, 'play'), played, `${name}: kinetics, played`);
    assert.equal(asked('keyframes', parsed, undefined, 'play'), listed, `${name}: keyframes, played`);
    for (const both of ['both', 'both, kinetics first']) assert.equal(asked(both, parsed, undefined, 'play'), played, `${name}: ${both}, played`);
    for (const kind of ['scroll', 'pointer']) {
      assert.equal(asked('kinetics', parsed, undefined, kind), scrubbed, `${name}: kinetics, ${kind}`);
      assert.equal(asked('keyframes', parsed, undefined, kind), false, `${name}: keyframes, ${kind}`);
      assert.equal(asked('both', parsed, undefined, kind), scrubbed, `${name}: both, ${kind}`);
    }
    assert.equal(asked('kinetics', parsed, 'pin', 'scroll'), true, `${name}: a key the driver cannot play`);
    assert.equal(asked('keyframes', parsed, 'pin', 'play'), false, `${name}: a key the driver cannot play is not a list`);
    /** A loop is `./keyframes`' whatever its lists, but for a keyframe only kinetics plays, or a key only kinetics reads. */
    const onlyKinetics = played && !listed;
    assert.equal(asked('keyframes', { ...parsed, loop: '2' }, undefined, 'play'), !onlyKinetics, `${name}: a loop`);
    assert.equal(asked('keyframes', { ...parsed, loop: '2', inertia: '1' }, undefined, 'play'), false, `${name}: a loop with inertia`);
  }
});

test('a value with no keyframes is nobody\'s, and a loop with none is asked of ./keyframes', () => {
  for (const seam of Object.keys(SEAMS)) assert.equal(asked(seam, { stagger: '10%' }, undefined, 'play'), false, seam);
  assert.equal(asked('keyframes', { loop: '2' }, undefined, 'play'), true);
});

test('one read of the keyframes a module, whatever they are', () => {
  let reads = 0;
  const counted = (text) => ({ play: '1', get keyframes() { reads++; return text; } });
  for (const [name, text] of ROWS) {
    for (const [seam, most] of [['kinetics', 1], ['keyframes', 1], ['both', 2], ['both, kinetics first', 2]]) {
      reads = 0;
      asked(seam, counted(text), undefined, 'play');
      assert.ok(reads >= 1, `CONTROL: ${name}, ${seam} read it`);
      assert.ok(reads <= most, `${name}, ${seam}: ${reads} reads`);
    }
  }
});
