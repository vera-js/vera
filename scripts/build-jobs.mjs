/**
 * **How many build jobs a clean build runs, and the memory Windows can still promise while it runs.**
 *
 *   const jobs = buildJobs();                 // '16' on Windows, undefined (wireit's own default) elsewhere
 *   const free = freeCommitBytes();           // Windows: the commit charge still available, in bytes; else null
 *
 * On the 16 GB Windows machine a build lost a job that could not start ("The system cannot execute the specified
 * program", a Winsock start failure, an early exit mid-hook) six times from 2026-11-20 to 2026-12-06 (the one count with
 * a denominator: 2 in about 22 clean builds), each at wireit's default of 2 x the logical CPUs, 32 jobs there; three of
 * the six were in the gate's clean build, which this caps, and three in builds run by hand. Commit used there: 10.8 GB at 32
 * jobs (measured once); 7.95 GB and 7.6 GB at 16 (two builds). Wall time is not claimed: it swings there with
 * whatever else runs (293 s and 683 s at 16, 342 s at 32). So on Windows the gate's clean
 * build (`clean-build.mjs`) runs 16 jobs (Brian, 2026-12-06: "Whatever you need to do to keep getting this built"),
 * and logs the free commit it starts with and the lowest it saw, so a failure that still happens arrives with its
 * reading. A hand-run `npm run build` keeps wireit's default unless `WIREIT_PARALLEL` is set. macOS and Linux keep
 * wireit's default: they overcommit, so free commit is not their limit. `WIREIT_PARALLEL` set by the caller wins
 * everywhere.
 */
import { spawnSync } from 'node:child_process';
import { cpus } from 'node:os';

/** The job count to pass as `WIREIT_PARALLEL`, or undefined to leave wireit's default. */
export const buildJobs = ({ platform = process.platform, env = process.env, logical = cpus().length } = {}) => {
  if (env.WIREIT_PARALLEL) return env.WIREIT_PARALLEL;
  if (platform !== 'win32') return undefined;
  return String(Math.max(1, Math.min(16, 2 * logical)));
};

/** Windows only: the commit charge still available (`FreeVirtualMemory`), in bytes; null elsewhere or when unread. */
export const freeCommitBytes = (platform = process.platform) => {
  if (platform !== 'win32') return null;
  const read = spawnSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory'], { encoding: 'utf8', timeout: 20000 });
  const kb = Number(read.stdout?.trim());
  return read.status === 0 && Number.isFinite(kb) && kb > 0 ? kb * 1024 : null;
};
