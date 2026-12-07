/**
 * **A clean build's job count** (`scripts/build-jobs.mjs`): 16 on Windows, where 32 jobs at once lost about one build in
 * 20 to a job that could not start; wireit's own default elsewhere; the caller's `WIREIT_PARALLEL` everywhere. And the
 * clean build passes it on and says so (`scripts/clean-build.mjs`), read from its source so the row runs in a second.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildJobs, freeCommitBytes } from '../scripts/build-jobs.mjs';

test('Windows runs 16 jobs on a machine with 16 logical CPUs, where wireit would run 32', () => {
  assert.equal(buildJobs({ platform: 'win32', env: {}, logical: 16 }), '16');
});

test('Windows never runs more jobs than wireit would: 2 x the logical CPUs on a small machine', () => {
  assert.equal(buildJobs({ platform: 'win32', env: {}, logical: 4 }), '8');
});

test('macOS and Linux keep wireit\'s default', () => {
  assert.equal(buildJobs({ platform: 'darwin', env: {}, logical: 16 }), undefined);
  assert.equal(buildJobs({ platform: 'linux', env: {}, logical: 16 }), undefined);
});

test('the caller\'s WIREIT_PARALLEL wins on every platform', () => {
  for (const platform of ['win32', 'darwin', 'linux']) assert.equal(buildJobs({ platform, env: { WIREIT_PARALLEL: '2' }, logical: 16 }), '2');
});

test('free commit is read on Windows only, as a positive byte count', () => {
  assert.equal(freeCommitBytes('darwin'), null);
  if (process.platform === 'win32') {
    const free = freeCommitBytes();
    assert.ok(free !== null && free > 2 ** 30, `CONTROL: a Windows machine has over 1 GB of commit free (read ${free})`);
  }
});

test('the clean build passes the job count to the build and prints it', () => {
  const source = readFileSync(new URL('../scripts/clean-build.mjs', import.meta.url), 'utf8');
  assert.match(source, /import \{ buildJobs, freeCommitBytes \} from '\.\/build-jobs\.mjs';/);
  assert.match(source, /WIREIT_PARALLEL: jobs/, 'the build is spawned with WIREIT_PARALLEL from buildJobs');
  assert.match(source, /clean build: \$\{jobs === undefined \? 'wireit default jobs' : `\$\{jobs\} jobs`\}/, 'the job count is printed');
});
