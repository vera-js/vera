/**
 * `bench/launch.mjs`: a hung browser launch is killed and retried once for the same sample; a second hang is a VOID.
 * The engine is a stub whose launch can hang (a promise that never settles) or return a browser, so the paths run
 * without a browser; the kill is injected and records what it was asked to kill.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLaunchVoid, killHung, launchGuard } from '../bench/launch.mjs';
import { withoutComments } from './source-comments.mjs';

/** A stub engine: each launch takes the next plan entry, 'hang' (never settles) or 'ok' (a browser that records close). */
const stubEngine = (plan) => {
  const closed = [];
  let calls = 0;
  return {
    closed,
    calls: () => calls,
    executablePath: () => '/stub/firefox',
    launch: () => {
      const step = plan[calls++];
      if (step === 'hang') return new Promise(() => {});
      return Promise.resolve({ id: calls, close: async () => closed.push(calls) });
    },
  };
};
const guardFor = () => {
  const lines = [];
  const killed = [];
  const guard = launchGuard({ timeoutMs: 30, log: (line) => lines.push(line), kill: (executable) => (killed.push(executable), [4242]) });
  return { guard, lines, killed };
};

test('a launch that returns is passed through, and nothing is retried or killed (CONTROL)', async () => {
  const engine = stubEngine(['ok', 'ok']);
  const { guard, lines, killed } = guardFor();
  assert.equal((await guard.launch(engine, {}, 'cell a')).id, 1);
  assert.equal((await guard.launch(engine, {}, 'cell a')).id, 2);
  assert.deepEqual([lines, killed, guard.stats.retries, guard.stats.launches], [[], [], 0, 2]);
  assert.match(guard.footer(), /^launch retries: 0; the slowest launch that returned took \d+ ms \(of 2; the timeout is 0.03 s\)$/);
});

test('a launch that hangs once is killed and retried for the same sample, and the retry is printed and counted', async () => {
  const engine = stubEngine(['hang', 'ok']);
  const { guard, lines, killed } = guardFor();
  const browser = await guard.launch(engine, {}, 'select:firefox sample 19');
  assert.equal(browser.id, 2, 'the second launch is the one returned');
  assert.equal(engine.calls(), 2);
  assert.deepEqual(killed, ['/stub/firefox'], 'the engine\'s own executable is what is killed');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^LAUNCH RETRY: select:firefox sample 19: the browser launch hung for 0.03 s; killed PID 4242; launching again for the same sample$/);
  assert.match(guard.footer(), /^launch retries: 1;/);
});

test('a second hang for the same sample is a VOID, never a dropped sample', async () => {
  const engine = stubEngine(['hang', 'hang', 'ok']);
  const { guard, killed } = guardFor();
  await assert.rejects(guard.launch(engine, {}, 'listbox:firefox sample 7'), (error) => {
    assert.ok(isLaunchVoid(error));
    assert.match(error.message, /^\[vera\] VOID: listbox:firefox sample 7: the browser launch hung for 0.03 s; killed PID 4242, the second hang for this sample/);
    return true;
  });
  assert.equal(engine.calls(), 2, 'no third launch');
  assert.equal(killed.length, 2, 'each hang killed');
});

test('only a launch is tried again: a browser that has returned is left alone, however long its sample hangs', async () => {
  const engine = stubEngine(['ok', 'ok']);
  const { guard, lines, killed } = guardFor();
  await guard.launch(engine, {}, 'sample 1');
  /** The sample's own work hangs for several times the launch's limit; its bound is the race's (`readyWithin`), not the guard's. */
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.deepEqual([engine.calls(), killed, lines, guard.stats.retries], [1, [], [], 0]);
});

test('a hung launch that returns late is closed, so it holds nothing', async () => {
  let release;
  const late = { close: async () => (late.closed = true), closed: false };
  const engine = {
    executablePath: () => '/stub/firefox',
    launch: (() => {
      let calls = 0;
      return () => (++calls === 1 ? new Promise((resolve) => (release = () => resolve(late))) : Promise.resolve({ id: 'second', close: async () => {} }));
    })(),
  };
  const { guard } = guardFor();
  assert.equal((await guard.launch(engine, {}, 'late')).id, 'second');
  release();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(late.closed, true);
});

test('the real kill: a child of this process running the engine\'s executable is killed with its own child, by PID', async () => {
  /** A child running this Node binary, which starts a grandchild: the shape of a browser and its content process. */
  const child = spawn(process.execPath, ['-e', "require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); setInterval(() => {}, 1000);"], { stdio: 'ignore' });
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const alive = (pid) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  assert.ok(alive(child.pid), 'CONTROL: the child runs');
  const killed = killHung(process.execPath);
  assert.equal(killed.length, 2, `the child and its grandchild: ${killed.join(', ')}`);
  assert.equal(killed.at(-1), child.pid, 'the child itself, after its descendant');
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.deepEqual(killed.filter(alive), [], 'both gone');
});

test('every browser the component race launches goes through the guard', () => {
  const race = withoutComments(readFileSync(new URL('../bench/components/race.mjs', import.meta.url), 'utf8'), 'race.mjs');
  const launches = (text) => [...text.matchAll(/([\w\]]+)\.launch\(/g)].map(([, on]) => on);
  /** The look, its check, the drawing, the run's own browser, the plant's calibration and Firefox's one a sample. */
  assert.deepEqual(launches(race), Array(6).fill('launches'));
  assert.deepEqual(launches('{ chromium }[ENGINE].launch(LAUNCH); engine.launch(LAUNCH)'), ['ENGINE]', 'engine'], 'PLANT: a bare launch is seen');
});
