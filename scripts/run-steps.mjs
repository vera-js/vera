/**
 * **The gate's step runner: each step run, timed and reported** (`scripts/gate.mjs` holds the list).
 *
 * Every ✓ or ✗ line ends with the step's wall time, a cooling wait before a step gets its own line with its length,
 * and the run ends with the total. The gate took 20 to 50 minutes and said nowhere which step the time went to, so a
 * slow gate could only be guessed at; a step that fails also writes its time into its full-output file.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { npmCommand } from './npm.mjs';

/**
 * Lines worth surfacing from anywhere in a failed step's output, not just the end of it.
 *
 * The tail is the right default — most tools put their summary last — but `@web/test-runner` does
 * not: it prints a session's error **above** the per-browser progress bars and the final summary. So
 * for two occurrences of the random browser failure the one line naming the cause was pushed out of
 * a twelve-line tail, and the flake stayed undiagnosed for want of output that had existed and been
 * discarded. A gate that reports a failure it has made unreadable is most of the way to a gate that
 * reports nothing.
 */
const NOTABLE = /\berror\b|timed out|timeout|did not (start|finish)|unable to (create|start)|unhandled|uncaught/i;

/**
 * What a browser row says when its reading was void and it was taken once more (`tests/browser/late-runner.js`). Such a row can end green, and a
 * green step keeps no output, so without this a gate that leaned on second readings looks like one that needed none.
 */
const VOID = 'VOID READING';

/** Kept out of the repo: files appearing and vanishing in the tree are what broke `tests/walk.mjs`. */
const logPath = (name) => join(tmpdir(), `vera-gate-${name.replace(/[^a-z0-9]+/gi, '-')}-${process.pid}.log`);

/** A wall time as a person reads it: tenths of a second under a minute (`4.2 s`), minutes and seconds above (`12 m 05 s`). */
export const duration = (ms) => {
  const tenths = Math.round(ms / 100);
  if (tenths < 600) return `${(tenths / 10).toFixed(1)} s`;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)} m ${String(seconds % 60).padStart(2, '0')} s`;
};

/** A wait shorter than this is the check itself, not a pause, and gets no line. */
const NOTICEABLE_MS = 1000;

/**
 * Runs `steps` (`[name, command, args]`) in order, calling `cool(name)` before each, and returns how many failed.
 * `write` takes every line printed; `now` is the clock (milliseconds).
 */
export const runSteps = (steps, { cool = () => {}, write = (text) => process.stdout.write(text), now = () => performance.now() } = {}) => {
  const say = (line) => write(`${line}\n`);
  const started = now();
  let failed = 0;
  for (const [name, command, args] of steps) {
    const before = now();
    cool(name);
    const waited = now() - before;
    if (waited >= NOTICEABLE_MS) say(`  (cooling before ${name}: ${duration(waited)})`);
    write(`  ${name.padEnd(26)}`);
    /**
     * A buffer far above any step's output (2026-11-17): at spawnSync's default 1 MiB, the development suite's output
     * (1.05 MB) got the step KILLED mid-run, and its log simply stopped, with no summary and no cause. A spawn error is
     * printed as the step's first line, so a killed or unstartable step names why.
     */
    /** npm and npx through `npmCommand`, which Windows needs (`scripts/npm.mjs`); everything else as named. */
    const [file, argv] = command === 'npm' || command === 'npx' ? npmCommand(command, args) : [command, args];
    const begun = now();
    const run = spawnSync(file, argv, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const took = duration(now() - begun);
    const full = ((run.stdout ?? '') + (run.stderr ?? '')).trimEnd();
    const lines = full.split('\n');
    const isGreen = run.status === 0;
    say(`${isGreen ? '✓' : '✗'}  ${took}`);
    const voids = lines.filter((line) => line.includes(VOID));
    if (voids.length) {
      say(`      ${voids.length} void reading(s), each taken once more:`);
      for (const line of voids) say(`      ${line.slice(line.indexOf(VOID))}`);
    }
    if (isGreen) continue;
    failed++;
    if (run.error) say(`      spawn: ${run.error.code ?? ''} ${run.error.message}`);

    const tail = lines.slice(-12);

    /** Deduped against the tail, so a summary line that already prints is not repeated. */
    const seen = new Set(tail);
    const notable = lines.filter((line) => NOTABLE.test(line) && !seen.has(line)).slice(0, 10);
    if (notable.length) {
      say('      — elsewhere in the output —');
      say(notable.map((line) => `      ${line}`).join('\n'));
      say('      — end of output —');
    }

    say(tail.map((line) => `      ${line}`).join('\n'));

    /** The whole thing, always, because the two filters above are guesses and the file is not. */
    const path = logPath(name);
    try {
      writeFileSync(path, `[gate] ${name}: exit ${run.status}, ${took}\n${full}`);
      say(`      full output: ${path}`);
    } catch (error) {
      say(`      (could not write the full output: ${error.message})`);
    }
  }
  const total = duration(now() - started);
  say(failed ? `\n  ${failed} step(s) failed, in ${total}.` : `\n  gate clean, in ${total}.`);
  return failed;
};
