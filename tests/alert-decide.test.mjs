/** **<vera-alert>'s decisions, with no DOM**: the word that says its severity, and whether it speaks when it appears. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechOf, wordOf } from '../packages/components/alert/src/alert/decide.ts';

test('the severity word: the author\'s, else English, else none', () => {
  assert.equal(wordOf('warning', null), 'Warning:');
  assert.equal(wordOf('danger', null), 'Error:');
  assert.equal(wordOf('warning', 'Attention'), 'Attention:');
  assert.equal(wordOf('warning', ''), '', 'an empty label says none');
  for (const own of ['Stop:', 'Erreur :', 'Halt!', '警告:']) assert.equal(wordOf('danger', ` ${own} `), own, 'its own punctuation');
  for (const none of [null, 'neutral', 'Warning', 'constructor']) assert.equal(wordOf(none, null), '', String(none));
});

test('a served alert is silent, one added later is polite, and announce decides for either', () => {
  assert.equal(speechOf(null, true), 'none');
  assert.equal(speechOf(null, false), 'polite');
  assert.equal(speechOf('assertive', true), 'assertive');
  assert.equal(speechOf('none', false), 'none');
  assert.equal(speechOf('loud', false), 'polite', 'an unknown word is no word');
});
