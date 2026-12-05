/**
 * **`isApple()`**: Mod is Meta on Apple's platforms, read from the client hints first and the older name after, in any
 * case. Every value either source gives is listed, so a platform the check gets wrong is red here by name.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isApple } from '../packages/components-utils/src/is-apple.ts';

/** A window whose navigator says only what is given: `hint` is userAgentData.platform, absent when undefined. */
const on = (platform, hint) => ({ navigator: { platform, ...(hint === undefined ? {} : { userAgentData: { platform: hint } }) } });

test('the older name: Apple\'s are found, iPadOS Safari\'s "MacIntel" among them, and no other', () => {
  const apple = ['MacIntel', 'MacPPC', 'iPhone', 'iPad', 'iPod', 'iPhone Simulator'];
  const other = ['Win32', 'Win64', 'Linux x86_64', 'Linux aarch64', 'Linux armv8l', 'Linux armv7l', 'FreeBSD amd64', ''];
  assert.deepEqual(apple.filter((name) => !isApple(on(name))), [], 'an Apple platform not found');
  assert.deepEqual(other.filter((name) => isApple(on(name))), [], 'another platform taken for Apple\'s');
});

test('the client hints, lower-case "macOS" first among them, and no other (CONTROL: Windows)', () => {
  const apple = ['macOS', 'iOS'];
  const other = ['Windows', 'Linux', 'Android', 'Chrome OS', 'Chromium OS', 'Fuchsia', 'Unknown'];
  assert.equal(isApple(on('Win32', 'Windows')), false, 'CONTROL');
  assert.deepEqual(apple.filter((hint) => !isApple(on('Win32', hint))), [], 'an Apple hint not found');
  assert.deepEqual(other.filter((hint) => isApple(on('MacIntel', hint))), [], 'the hints are read first: another hint is not Apple\'s');
});

test('an empty hint falls back to the older name', () => {
  assert.equal(isApple(on('MacIntel', '')), true);
  assert.equal(isApple(on('Win32', '')), false);
});
