/**
 * `bench/launch.mjs`: a hung browser launch is killed and retried once for the same sample; a second hang is a VOID.
 * The engine is a stub whose launch can hang (a promise that never settles) or return a browser, so the paths run
 * without a browser; the kill is injected and records what it was asked to kill.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hungOf, isLaunchVoid, isRunning, killHung, launchGuard } from '../bench/launch.mjs';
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

const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** Until `probe` holds, for at most five seconds. */
const until = async (probe) => {
  for (let i = 0; i < 100 && !probe(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
  return probe();
};

test('a process that is older than its parent is another\'s orphan on Windows, and is not killed with it', () => {
  const each = (pid, ppid, started, path = 'x.exe') => ({ pid, ppid, started: BigInt(started), path });
  const all = [
    each(10, 1, 100, 'node.exe'),
    each(20, 10, 200, 'browser.exe'),
    each(21, 20, 210),
    /** Two that had the number 20, and one 10, for a parent long gone; the first has a child of its own. */
    each(30, 20, 50),
    each(31, 30, 60),
    each(32, 20, 199),
    each(33, 10, 90, 'browser.exe'),
    /** The child of this process that is no browser. */
    each(40, 10, 220),
  ];
  assert.deepEqual(hungOf(all, 10, 'browser.exe', 'win32'), [21, 20]);
  /** One started in the same tick is its child. */
  assert.deepEqual(hungOf([...all, each(22, 20, 200)], 10, 'browser.exe', 'win32'), [21, 22, 20]);
  /** CONTROL: by the numbers alone the others are taken too. */
  assert.deepEqual(hungOf(all, 10, 'browser.exe', 'linux'), [21, 31, 30, 32, 20, 33]);
});

test('the real kill: a child of this process running the engine\'s executable is killed with its own child, by PID', async () => {
  /** A child running this Node binary, which starts a grandchild: the shape of a browser and its content process. */
  const child = spawn(process.execPath, ['-e', "require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); setInterval(() => {}, 1000);"], { stdio: 'ignore' });
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.ok(isAlive(child.pid), 'CONTROL: the child runs');
  const killed = killHung(process.execPath);
  assert.equal(killed.length, 2, `the child and its grandchild: ${killed.join(', ')}`);
  assert.equal(killed.at(-1), child.pid, 'the child itself, after its descendant');
  await new Promise((resolve) => setTimeout(resolve, 500));
  assert.deepEqual(killed.filter(isAlive), [], 'both gone');
});

test('a hang where no process is found is a VOID at once: the hung browser may still run beside a retry', async () => {
  const engine = stubEngine(['hang', 'ok']);
  const guard = launchGuard({ timeoutMs: 30, log: () => {}, kill: () => [] });
  await assert.rejects(guard.launch(engine, {}, 'select:webkit start'), (error) => {
    assert.ok(isLaunchVoid(error));
    assert.match(error.message, /no process running \/stub\/firefox was found to kill, so it may still run: end it by hand/);
    return true;
  });
  assert.equal(engine.calls(), 1, 'it was not launched again');
});

test('a launch that is refused is thrown as it is, and leaves no timer to hold the process', async () => {
  const timers = () => process.getActiveResourcesInfo().filter((name) => name === 'Timeout').length;
  const before = timers();
  const { guard, killed } = guardFor();
  const refused = new Error('no such browser');
  const slow = launchGuard({ timeoutMs: 60_000, log: () => {}, kill: () => [1] });
  for (const each of [guard, slow]) await assert.rejects(each.launch({ executablePath: () => '', launch: () => Promise.reject(refused) }, {}, 'cell'), refused);
  assert.deepEqual([killed, timers()], [[], before]);
});

test('a process runs an executable by its path, or as the word after an interpreter, and never by a later word', () => {
  const script = '/pw/my browsers/webkit-2388/pw_run.sh';
  for (const command of [script, `${script} --inspector-pipe`, `bash ${script} --inspector-pipe`, `/bin/bash ${script}`]) assert.ok(isRunning(command, script, 'darwin'), command);
  for (const command of [`bash ${script}.bak`, `${script}2 --x`, `node race.mjs ${script}`, 'caffeinate -dimsu -w 41', '']) assert.ok(!isRunning(command, script, 'darwin'), command);
  assert.ok(isRunning('C:\\pw\\Firefox.exe', 'c:\\pw\\firefox.exe', 'win32'));
  assert.ok(!isRunning('C:\\pw\\firefox.exe.old', 'c:\\pw\\firefox.exe', 'win32'));
});

test("the real kill through a shell script, as Playwright starts WebKit on a Mac: the script and what it started are gone, and another child lives", { skip: process.platform === 'win32' && 'a script is no process of its own on Windows, and no engine is started by one there' }, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'vera-launch-'));
  const script = join(folder, 'pw_run.sh');
  /** Not `exec`: the browser is the script's child. The line after it keeps the shell from replacing itself with its last command. */
  writeFileSync(script, `#!/usr/bin/env bash\n"${process.execPath}" -e 'console.log(process.pid); setInterval(() => {}, 1000)'\necho ended\n`, { mode: 0o755 });
  const beside = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  const child = spawn(script, ['--inspector-pipe'], { stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    const started = Number(await new Promise((resolve) => child.stdout.once('data', resolve)));
    assert.notEqual(started, child.pid, 'CONTROL: the browser is not the script');
    const killed = killHung(script);
    assert.deepEqual(killed, [started, child.pid], 'what it started first, then the script');
    assert.ok(await until(() => !isAlive(started) && (child.signalCode ?? child.exitCode) !== null), 'both are gone');
    assert.ok(isAlive(beside.pid), 'CONTROL: a child that runs something else is alive');
  } finally {
    child.kill('SIGKILL');
    beside.kill('SIGKILL');
    rmSync(folder, { recursive: true, force: true });
  }
});

test('every browser the component race launches goes through the guard', () => {
  const race = withoutComments(readFileSync(new URL('../bench/components/race.mjs', import.meta.url), 'utf8'), 'race.mjs');
  const launches = (text) => [...text.matchAll(/([\w\]]+)\.launch\(/g)].map(([, on]) => on);
  /** The look, its check, the drawing, the run's own browser, the plant's calibration and Firefox's one a sample. */
  assert.deepEqual(launches(race), Array(6).fill('launches'));
  assert.deepEqual(launches('{ chromium }[ENGINE].launch(LAUNCH); engine.launch(LAUNCH)'), ['ENGINE]', 'engine'], 'PLANT: a bare launch is seen');
});
