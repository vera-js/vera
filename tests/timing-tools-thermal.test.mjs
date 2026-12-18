/**
 * **Every timing tool waits for thermal pressure 0 before each sample** — read from its source, because the gate cannot
 * be observed from outside: a tool without it measures happily at any pressure. A race tool copied without the check
 * sampled at pressure 1 (2026-12-10), and a grep at sign-off is a habit, not a check, so the tools are a declared list
 * read here: each names its sample loop, its gate call and the first statement that starts a sample, and the call must
 * sit inside the loop before that statement. A timing tool joins this list when it is written.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
/** `loop`: the sample loop's opening line (exactly once in the file); `gate`: the wait; `sample`: what starts a sample. */
const TOOLS = [
  { file: 'bench/components/race.mjs', loop: '  for (const arm of order) {', gate: 'await thermalWaitAsync();', sample: 'launches.launch(engine, LAUNCH' },
  { file: 'bench/dom/race.mjs', loop: '    while (queue.length) {', gate: 'await cool();', sample: 'startSampler()' },
];

/** Why `text` fails the rule for `tool`, or `undefined` when the gate sits in the loop before the sample starts. */
const problem = (text, { loop, gate, sample }) => {
  const at = text.indexOf(loop);
  if (at < 0 || text.indexOf(loop, at + 1) >= 0) return `the loop opener occurs ${at < 0 ? 'nowhere' : 'more than once'}`;
  const gateAt = text.indexOf(gate, at);
  const sampleAt = text.indexOf(sample, at);
  if (sampleAt < 0) return 'no sample starts inside the loop';
  if (gateAt < 0 || gateAt > sampleAt) return `no ${gate} before the loop's first ${sample}`;
  return undefined;
};

test('the declared list is the size it says (a tool dropped from it is a change made here, not by accident)', () => {
  assert.equal(TOOLS.length, 2);
});

for (const tool of TOOLS) {
  test(`${tool.file}: waits for thermal pressure 0 before every sample`, () => {
    assert.equal(problem(readFileSync(new URL(tool.file, ROOT), 'utf8'), tool), undefined);
  });
}

test('PLANTED: a tool with its gate removed fails the rule, by name', () => {
  for (const tool of TOOLS) {
    const text = readFileSync(new URL(tool.file, ROOT), 'utf8');
    const at = text.indexOf(tool.loop);
    const gateAt = text.indexOf(tool.gate, at);
    const planted = text.slice(0, gateAt) + text.slice(gateAt + tool.gate.length);
    assert.equal(problem(planted, tool), `no ${tool.gate} before the loop's first ${tool.sample}`, tool.file);
  }
});
