/**
 * **A browser launch that cannot hang a race** (2026-12-18). The component race starts a fresh Firefox for every page,
 * hundreds of launches a cell, and on a Windows laptop one in a few hundred never returned: 18 `browserType.launch`
 * calls succeeded, the 19th waited 25 minutes with no output (40 standalone headed launch/close cycles were all fine,
 * so the rate is low and unknown). A launch here waits `timeoutMs` (60 s; the slowest normal headed launch is printed
 * in the footer, so the margin can be read); a hung one has its process tree killed by exact PID and is retried ONCE
 * for the same sample, so the arm order and the asserted counts stay as planned. A second hang for that sample throws
 * a VOID error, which ends the cell: it is run again alone, once, never left with a sample silently missing.
 *
 * The hung browser is found as this process's children running the engine's own executable
 * (`engine.executablePath()`), read at the moment of the hang: a launch has not returned, so no handle names it, and the
 * race holds no other browser of that engine while it launches (Firefox: one per page, closed before the next;
 * Chromium and WebKit: one launch at the start). Any other child (a keep-awake helper) runs another executable. **A hang
 * where none is found is a VOID at once**: a browser that may still be running beside the retry would spoil its timing.
 */
import { execFileSync } from 'node:child_process';

/** Whether an error is a launch VOID (a second hang for one sample). */
export const isLaunchVoid = (error) => error?.launchVoid === true;

/** Every running process as `{ pid, ppid, path, started }`: Windows through CIM, elsewhere through `ps`. `started` is Windows' alone, in its ticks: elsewhere an orphan gets a living parent. */
const processes = () => {
  if (process.platform === 'win32') {
    const out = execFileSync(
      'powershell',
      ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId)|$($_.ParentProcessId)|$(if ($_.CreationDate) { $_.CreationDate.ToUniversalTime().Ticks })|$($_.ExecutablePath)" }'],
      { encoding: 'utf8', windowsHide: true },
    );
    return out.split(/\r?\n/).filter(Boolean).map((line) => {
      const [pid, ppid, started, path] = line.split('|');
      return { pid: Number(pid), ppid: Number(ppid), path: path ?? '', started: BigInt(started || 0) };
    });
  }
  return execFileSync('ps', ['-A', '-o', 'pid=,ppid=,command='], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [, pid, ppid, path] = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line) ?? [];
      return { pid: Number(pid), ppid: Number(ppid), path: path ?? '' };
    });
};

/**
 * Whether a process runs `executable`: Windows gives the path alone, `ps` the whole command line. Playwright's WebKit on a
 * Mac is a shell script that starts the browser as its child, so there the line reads `bash …/pw_run.sh …`: the executable
 * also counts as the first word after an interpreter, never anywhere later in the line.
 */
export const isRunning = (command, executable, platform = process.platform) => {
  if (platform === 'win32') return command.toLowerCase() === executable.toLowerCase();
  return [command, command.slice(command.indexOf(' ') + 1)].some((line) => line === executable || line.startsWith(`${executable} `));
};

/**
 * The PIDs to kill for `self`: each child of it running `executable`, with every descendant, descendants first. An orphan on Windows keeps the number of a parent that is gone,
 * and the number is given out again: one that is older than its parent is somebody else's (fifteen were killed for two, 2026-12-31).
 */
export const hungOf = (all, self, executable, platform = process.platform) => {
  const childrenOf = ({ pid, started }) => all.filter((each) => each.ppid === pid && each.pid !== pid && (platform !== 'win32' || each.started >= started));
  const own = all.find(({ pid }) => pid === self);
  const order = [];
  const visit = (each) => {
    for (const child of childrenOf(each)) visit(child);
    order.push(each.pid);
  };
  if (own !== undefined) for (const each of childrenOf(own)) if (isRunning(each.path, executable, platform)) visit(each);
  return order;
};

/**
 * Kills the hung launch: each child of this process running `executable`, with every descendant, by exact PID.
 * Returns the PIDs killed (descendants first, so none is re-parented away before its turn).
 */
export const killHung = (executable) => {
  const order = hungOf(processes(), process.pid, executable);
  for (const pid of order) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* exited since the listing */
    }
  }
  return order;
};

const HUNG = Symbol('hung');

/**
 * A launcher for one race: `launch(engine, options, label)` resolves to a browser or throws a VOID error, and
 * `footer()` is the line the race prints (retries, and the slowest launch that returned). `kill` and `log` are injected
 * by the tests; the race uses the defaults.
 */
export const launchGuard = ({ timeoutMs = 60_000, kill = killHung, log = console.log } = {}) => {
  const stats = { launches: 0, retries: 0, slowestMs: 0 };
  const launch = async (engine, options, label) => {
    for (let attempt = 1; ; attempt++) {
      const started = performance.now();
      const pending = engine.launch(options);
      let timer;
      let got;
      try {
        got = await Promise.race([pending, new Promise((resolve) => (timer = setTimeout(resolve, timeoutMs, HUNG)))]);
      } finally {
        /** A launch that is refused leaves by here too, and the timer would hold the process for its whole length. */
        clearTimeout(timer);
      }
      if (got !== HUNG) {
        stats.launches++;
        stats.slowestMs = Math.max(stats.slowestMs, performance.now() - started);
        return got;
      }
      /** A launch that returns after all is closed, so it holds nothing. */
      pending.then(
        (browser) => browser.close(),
        () => {},
      );
      const killed = kill(engine.executablePath());
      const said = `${label}: the browser launch hung for ${timeoutMs / 1000} s; ${killed.length ? `killed PID ${killed.join(', ')}` : `no process running ${engine.executablePath()} was found to kill, so it may still run`}`;
      if (killed.length === 0) throw Object.assign(new Error(`[vera] VOID: ${said}: end it by hand, then run the cell again alone, once`), { launchVoid: true });
      if (attempt === 2) throw Object.assign(new Error(`[vera] VOID: ${said}, the second hang for this sample: run the cell again alone, once`), { launchVoid: true });
      stats.retries++;
      log(`LAUNCH RETRY: ${said}; launching again for the same sample`);
    }
  };
  const footer = () => `launch retries: ${stats.retries}; the slowest launch that returned took ${Math.round(stats.slowestMs)} ms (of ${stats.launches}; the timeout is ${timeoutMs / 1000} s)`;
  return { launch, footer, stats };
};
