/**
 * **The gate says where its time went** (Brian, 2026-12-12): every ✓ or ✗ line carries the step's wall time, a cooling
 * wait before a step has its own line with its length, the run ends with its total, and a failed step's full-output
 * file names its time. Driven through `runSteps`, the runner `scripts/gate.mjs` hands its list to, with two planted
 * steps (one that passes after a known sleep, one that fails) and a cooling call that sleeps, so each printed time is
 * checked against a wait the test made.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url);
const { duration, runSteps } = await import(new URL('scripts/run-steps.mjs', ROOT).href);

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** Seconds as printed by `duration` under a minute, or null when the line carries none. */
const secondsIn = (line) => {
  const found = /([\d.]+) s\b/.exec(line);
  return found ? Number(found[1]) : null;
};

test('duration: tenths of a second under a minute, minutes and two-digit seconds from one', () => {
  assert.equal(duration(0), '0.0 s');
  assert.equal(duration(4_240), '4.2 s');
  assert.equal(duration(59_940), '59.9 s');
  assert.equal(duration(59_960), '1 m 00 s', 'a time that would round to 60.0 s reads as a minute');
  assert.equal(duration(60_000), '1 m 00 s');
  assert.equal(duration(754_400), '12 m 34 s');
});

test('each step line ends with its wall time, a cooling wait has its own line, and the run ends with its total', () => {
  const name = `planted-fail-${process.pid}`;
  const steps = [
    ['planted-pass', process.execPath, ['-e', 'setTimeout(() => {}, 1200)']],
    [name, process.execPath, ['-e', 'console.log("a planted failure"); process.exit(3)']],
  ];
  let out = '';
  const cooled = [];
  const failed = runSteps(steps, {
    cool: (step) => {
      cooled.push(step);
      if (step === name) sleep(1100);
    },
    write: (text) => { out += text; },
  });
  const lines = out.split('\n');

  assert.equal(failed, 1, 'the planted failure is counted');
  assert.deepEqual(cooled, ['planted-pass', name], 'cooled before every step, in order');

  const pass = lines.filter((line) => line.includes('planted-pass') && line.includes('✓'));
  const fail = lines.filter((line) => line.includes(name) && line.includes('✗'));
  assert.equal(pass.length, 1, `one ✓ line for the passing step:\n${out}`);
  assert.equal(fail.length, 1, `one ✗ line for the failing step:\n${out}`);
  assert.ok(secondsIn(pass[0]) >= 1.2, `the ✓ line carries the step's 1.2 s or more: ${pass[0]}`);
  assert.ok(secondsIn(fail[0]) !== null, `the ✗ line carries a time: ${fail[0]}`);

  const cooling = lines.filter((line) => line.includes('(cooling before'));
  assert.equal(cooling.length, 1, `only the wait of a second or more gets a line:\n${out}`);
  assert.ok(cooling[0].includes(name) && secondsIn(cooling[0]) >= 1.1, `the cooling line names its step and its 1.1 s: ${cooling[0]}`);

  const total = lines.find((line) => line.includes('1 step(s) failed, in'));
  assert.ok(total && secondsIn(total) >= 2.3, `the last line gives the total, both waits included: ${total}`);

  const logLine = lines.find((line) => line.includes('full output:'));
  assert.ok(logLine, `the failed step writes its full output:\n${out}`);
  const path = logLine.split('full output: ')[1].trim();
  const log = readFileSync(path, 'utf8');
  rmSync(path);
  assert.match(log, new RegExp(`^\\[gate\\] ${name}: exit 3, [\\d.]+ s\\n`), 'its file opens with the exit code and the time');
  assert.ok(log.includes('a planted failure'), 'and holds the step\'s output');
});

test('a void reading is counted and named under its step, green or red, and a step with none says nothing of them', () => {
  const red = `planted-void-red-${process.pid}`;
  const said = (name) => `VOID READING in WebKit 27, read once more: ${name}: 412 ms between two inputs`;
  const program = (names, code) => ['-e', `${names.map((name) => `console.log(${JSON.stringify(`   \u001b[36m ${said(name)}`)});`).join('')} process.exit(${code})`];
  let out = '';
  const failed = runSteps(
    [
      ['planted-void', process.execPath, program(['one row', 'another row'], 0)],
      ['planted-plain', process.execPath, ['-e', 'console.log("nothing void here")']],
      [red, process.execPath, program(['a third row'], 3)],
    ],
    { write: (text) => { out += text; } },
  );
  rmSync(out.split('full output: ')[1].split('\n')[0].trim());
  assert.equal(failed, 1, `a void reading fails no step by itself:\n${out}`);
  const lines = out.split('\n');
  const at = lines.findIndex((line) => line.includes('planted-void ') && line.includes('✓'));
  assert.deepEqual(lines.slice(at + 1, at + 4), ['      2 void reading(s), each taken once more:', `      ${said('one row')}`, `      ${said('another row')}`]);
  assert.match(lines[at + 4], /planted-plain +✓/, `the step after has no such line:\n${out}`);
  const redAt = lines.findIndex((line) => line.includes(red) && line.includes('✗'));
  assert.deepEqual(lines.slice(redAt + 1, redAt + 3), ['      1 void reading(s), each taken once more:', `      ${said('a third row')}`]);
});

test('the words the gate looks for are the ones a browser row says', () => {
  const says = readFileSync(new URL('tests/browser/late-runner.js', ROOT), 'utf8');
  assert.match(says, /console\.log\(`VOID READING in \$\{ON\}, /);
});

test('the gate runs its list through runSteps, so the rows above are the gate\'s', () => {
  const gate = readFileSync(new URL('scripts/gate.mjs', ROOT), 'utf8');
  assert.match(gate, /import \{[^}]*\brunSteps\b[^}]*\} from '\.\/run-steps\.mjs'/);
  assert.match(gate, /runSteps\(steps, \{ cool \}\)/);
  assert.doesNotMatch(gate, /spawnSync/, 'no second runner left in the gate');
});
