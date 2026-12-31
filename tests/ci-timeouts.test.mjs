/**
 * **The release's wait outlasts CI, and fits inside the release job** (2026-11-21). Three numbers in three files are one
 * budget: CI's caps (`ci.yml`'s `timeout-minutes`, one per job, summed along its longest chain of `needs`), the wait (`scripts/wait-for-ci.mjs`: `WAIT_ATTEMPTS` polls
 * `WAIT_MS` apart) and the release job's cap (`release.yml`'s). A wait shorter than CI's cap plus the time CI's jobs sit
 * queued gives up on a run still allowed to pass, and fails a good release; a release cap shorter than the wait plus the
 * steps around it kills the job mid-wait. Raising one cap alone breaks one of the two, so this reads all three.
 *
 * The margins are measured, never guessed (GitHub's API, the run's `createdAt` to each job's `startedAt`, and each
 * release step's own times): QUEUE_MINUTES is the longest a CI job waited for a runner, POLL_SECONDS the longest one
 * `gh run list` took, and AROUND_MINUTES the release job's steps before and after the wait together.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WAIT_ATTEMPTS, WAIT_MS } from '../scripts/wait-for-ci.mjs';

/**
 * MEASURED on 2026-11-21, each rounded UP to the whole unit: 18 CI jobs of 15 green runs on main waited 2–3 s for a
 * runner, but one waited 11.2 minutes; one wait polled 48 times 30.42–30.63 s apart; and of 10 release runs the steps
 * before the wait took at most 0.07 minutes and the steps after it (npm, install, build, publish) at most 4.47.
 *
 * AROUND_MINUTES again on 2026-12-31: the build after the wait is the whole build, 21.1 minutes that day; CI's own took 23.9
 * minutes on one runner and more than 40 on another, so this one may be about 42, and 60 leaves it room.
 */
const QUEUE_MINUTES = 12;
const POLL_SECONDS = 1;
const AROUND_MINUTES = 60;

const read = (file) => readFileSync(new URL(`../.github/workflows/${file}`, import.meta.url), 'utf8');

/** The one `timeout-minutes` in a workflow of one job: exactly one, or the reading is not of the cap this test means. */
const capOf = (file) => {
  const caps = [...read(file).matchAll(/^\s+timeout-minutes:\s*(\d+)\s*$/gm)];
  assert.equal(caps.length, 1, `${file} holds exactly one timeout-minutes (it has ${caps.length})`);
  return Number(caps[0][1]);
};

/**
 * Each job of a workflow, by its key under `jobs:` (two spaces in), with its cap (four spaces in, exactly one) and the
 * jobs it `needs` (one name or a list). A job with no cap, or two, is refused: the reading would not be its cap.
 */
const jobsOf = (text) => {
  const jobs = new Map();
  let at = null;
  for (const line of text.slice(text.indexOf('\njobs:\n') + '\njobs:\n'.length).split('\n')) {
    const job = /^ {2}([\w-]+):\s*$/.exec(line);
    if (job) jobs.set((at = job[1]), { caps: [], needs: [] });
    else if (/^\S/.test(line)) break;
    else if (at !== null) {
      const cap = /^ {4}timeout-minutes:\s*(\d+)\s*$/.exec(line);
      if (cap) jobs.get(at).caps.push(Number(cap[1]));
      const needs = /^ {4}needs:\s*\[?([\w\s,-]+?)\]?\s*$/.exec(line);
      if (needs) jobs.get(at).needs.push(...needs[1].split(',').map((name) => name.trim()));
    }
  }
  for (const [name, { caps }] of jobs) assert.equal(caps.length, 1, `job ${name} holds exactly one timeout-minutes (it has ${caps.length})`);
  return jobs;
};

/** The longest chain of jobs by `needs`: its caps summed, and its stages counted (each one queues for a runner). */
const longestPath = (jobs) => {
  const through = (name) => {
    const job = jobs.get(name);
    assert.ok(job, `a job needs ${name}, which the workflow does not have`);
    const before = job.needs.map(through).reduce((a, b) => (a.minutes >= b.minutes ? a : b), { minutes: 0, stages: 0 });
    return { minutes: before.minutes + job.caps[0], stages: before.stages + 1 };
  };
  return [...jobs.keys()].map(through).reduce((a, b) => (a.minutes >= b.minutes ? a : b));
};

/** Every margin the budget breaks, in words; empty when it holds. */
const broken = ({ ci, stages, attempts, ms, release }) => {
  const shortest = (attempts * ms) / 60000;
  const longest = (attempts * (ms + POLL_SECONDS * 1000)) / 60000;
  const problems = [];
  if (shortest < ci + stages * QUEUE_MINUTES)
    problems.push(`the wait (${shortest} min) ends before CI's longest path (${ci}) plus a queue per stage (${stages} × ${QUEUE_MINUTES})`);
  if (release < longest + AROUND_MINUTES) problems.push(`the release cap (${release}) ends before the longest wait (${longest} min) plus the steps around it (${AROUND_MINUTES})`);
  return problems;
};

test('the wait outlasts CI plus its queue, and the release job outlasts the wait plus its other steps', () => {
  const path = longestPath(jobsOf(read('ci.yml')));
  const actual = { ci: path.minutes, stages: path.stages, attempts: WAIT_ATTEMPTS, ms: WAIT_MS, release: capOf('release.yml') };
  assert.deepEqual(broken(actual), [], JSON.stringify(actual));
  /** CONTROLS: each margin can fail, by its own message — CI's path raised alone, then the release cap lowered alone. */
  assert.match(broken({ ...actual, ci: actual.ci + 30 }).join('\n'), /ends before CI's longest path/);
  assert.match(broken({ ...actual, release: actual.release - 30 }).join('\n'), /the release cap/);
});

test('the longest path is read along needs, and a job without its one cap is refused', () => {
  const jobs = 'x\njobs:\n  build:\n    timeout-minutes: 30\n  slow:\n    needs: build\n    timeout-minutes: 40\n  quick:\n    needs: [build]\n    timeout-minutes: 10\n';
  assert.deepEqual(longestPath(jobsOf(jobs)), { minutes: 70, stages: 2 });
  /** CONTROL: the same jobs with no `needs` give the single longest job, one stage. */
  assert.deepEqual(longestPath(jobsOf(jobs.replaceAll(/ {4}needs:.*\n/g, ''))), { minutes: 40, stages: 1 });
  assert.throws(() => jobsOf('x\njobs:\n  build:\n    runs-on: ubuntu-latest\n'), /exactly one timeout-minutes/);
});
