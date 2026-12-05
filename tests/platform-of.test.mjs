/**
 * **`platformOf()`**, the one platform check every component shares: kbd spells by it, and command-palette, menu and
 * markdown-editor take Mod as Meta where it says `'apple'`. The client hints first, the older name after, in any case.
 * Every value either source gives is listed, so a platform the check gets wrong is red here by name. kbd's own rows
 * read the same function through its bundle.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { platformOf } from '../packages/components-utils/src/platform.ts';

/** A navigator that says only what is given: `hint` is userAgentData.platform, absent when undefined. */
const on = (platform, hint) => ({ platform, ...(hint === undefined ? {} : { userAgentData: { platform: hint } }) });
const wrong = (expected, names, hint) => names.filter((name) => platformOf(hint === undefined ? on(name) : on(hint, name)) !== expected);

test('the older name: Apple\'s (iPadOS Safari\'s "MacIntel" among them), Windows\', and every other', () => {
  assert.deepEqual(wrong('apple', ['MacIntel', 'MacPPC', 'iPhone', 'iPad', 'iPod', 'iPod touch', 'iPhone Simulator']), []);
  assert.deepEqual(wrong('windows', ['Win32', 'Win64', 'Windows']), []);
  assert.deepEqual(wrong('other', ['Linux x86_64', 'Linux aarch64', 'Linux armv8l', 'Linux armv7l', 'FreeBSD amd64', '']), []);
});

test('the client hints, lower-case "macOS" first among them, read before the older name (CONTROL: Windows over Win32)', () => {
  assert.equal(platformOf(on('Win32', 'Windows')), 'windows', 'CONTROL');
  assert.deepEqual(wrong('apple', ['macOS', 'iOS'], 'Win32'), [], 'an Apple hint over Win32');
  assert.deepEqual(wrong('other', ['Linux', 'Android', 'Chrome OS', 'Chromium OS', 'Fuchsia', 'Unknown'], 'MacIntel'), [], 'another hint over MacIntel');
});

test('an empty hint, or none at all, falls back to the older name', () => {
  assert.equal(platformOf(on('MacIntel', '')), 'apple');
  assert.equal(platformOf(on('Win32', '')), 'windows');
  assert.equal(platformOf({}), 'other');
});
