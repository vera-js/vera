/**
 * **The shorter gate refuses what is not its own** (`scripts/patterns-scope.mjs`), on small checkouts made here: each way out of
 * the folder, each doubt about the built files, each commit message that may not go out, beside the change it lets through.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { builtDigest, recordPath } from '../scripts/gate-record.mjs';
import { scopeOf } from '../scripts/patterns-scope.mjs';

const DIRS = ['packages/tabs'];
const home = mkdtempSync(join(tmpdir(), 'vera-scope-'));
after(() => rmSync(home, { recursive: true, force: true }));
let made = 0;

/** A checkout whose main has one package, built, and one pattern; a green gate is recorded on main. */
const checkout = () => {
  const root = join(home, String(made++));
  mkdirSync(root);
  const git = (...args) => execFileSync('git', ['-C', root, '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const commit = (message, as = 'One') => {
    git('add', '-A');
    git('-c', `user.name=${as}`, '-c', 'user.email=one@example.com', 'commit', '-q', '--allow-empty', '-m', message);
  };
  git('init', '-q', '-b', 'main');
  write('.gitignore', 'dist/\n');
  write('packages/tabs/src/a.ts', 'export {};\n');
  write('packages/tabs/dist/a.min.js', 'built');
  write('packages/patterns/README.md', 'Patterns\n');
  write('packages/patterns/features/1/pattern.html', 'one\n');
  commit('main');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  const record = (commit = git('rev-parse', 'HEAD')) => writeFileSync(recordPath(root), JSON.stringify({ commit, built: Object.fromEntries(DIRS.map((dir) => [dir, builtDigest(join(root, dir))])) }));
  record();
  return { root, git, write, commit, record, read: (fetch = () => {}) => scopeOf(root, { fetch, dirs: DIRS }) };
};
const added = () => {
  const one = checkout();
  one.write('packages/patterns/features/2/pattern.html', 'two\n');
  one.commit('patterns: features, version 2');
  return one;
};

test('CONTROL: a new version alone is let through, and named', () => {
  assert.deepEqual(added().read(), { refusals: [], ids: ['features/2'], shared: false });
});

test('the page they all stand on runs them all; words alone run none', () => {
  const page = checkout();
  page.write('packages/patterns/index.html', '<!doctype html>\n');
  page.commit('patterns: the page');
  assert.deepEqual(page.read(), { refusals: [], ids: [], shared: true });
  const words = checkout();
  words.write('packages/patterns/README.md', 'Patterns to copy\n');
  words.commit('patterns: words');
  assert.deepEqual(words.read(), { refusals: [], ids: [], shared: false });
});

const refused = (one, words, fetch) => {
  const { refusals } = one.read(fetch);
  assert.ok(refusals.some((line) => words.test(line)), `${words} is not among: ${refusals.join(' | ') || '(none)'}`);
};

test('a file outside is refused: added, renamed in or out, or changed and changed back', () => {
  const beside = added();
  beside.write('packages/patterns-more/x.md', 'x\n');
  beside.commit('beside it');
  refused(beside, /outside packages\/patterns\/: packages\/patterns-more\/x\.md/);

  const into = added();
  into.git('mv', 'packages/tabs/src/a.ts', 'packages/patterns/features/2/a.ts');
  into.commit('into it');
  refused(into, /outside packages\/patterns\/: packages\/tabs\/src\/a\.ts/);

  const from = added();
  from.git('mv', 'packages/patterns/README.md', 'README.md');
  from.commit('out of it');
  refused(from, /outside packages\/patterns\/: README\.md/);

  const back = added();
  back.write('packages/tabs/src/a.ts', 'export const a = 1;\n');
  back.commit('there');
  back.write('packages/tabs/src/a.ts', 'export {};\n');
  back.commit('and back');
  refused(back, /outside packages\/patterns\/: packages\/tabs\/src\/a\.ts/);
});

test('a version that is out does not change: edited, added to, or taken away', () => {
  for (const change of [(one) => one.write('packages/patterns/features/1/pattern.html', 'mended\n'), (one) => one.write('packages/patterns/features/1/more.css', 'x\n'), (one) => one.git('rm', '-q', 'packages/patterns/features/1/pattern.html')]) {
    const one = checkout();
    change(one);
    one.commit('patterns: a mend');
    refused(one, /features\/1 is out already/);
  }
});

test('main that cannot be fetched, or has moved, and an empty range', () => {
  refused(added(), /could not be fetched \(no network\)/, () => {
    throw new Error('no network');
  });
  const behind = added();
  const mine = behind.git('rev-parse', 'HEAD');
  behind.git('checkout', '-q', '-b', 'theirs', 'origin/main');
  behind.commit('theirs');
  behind.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  behind.git('checkout', '-q', mine);
  refused(behind, /origin\/main has commits HEAD does not/);
  refused(checkout(), /no commit since origin\/main/);
});

test('a change in no commit, and a file that is not a plain one', () => {
  const loose = added();
  loose.write('packages/patterns/features/2/pattern.css', 'x\n');
  refused(loose, /in no commit: \?\? packages\/patterns\/features\/2\/pattern\.css/);

  /** Written into the index, since making a link asks for a right not every machine gives. */
  const link = added();
  link.write('target.txt', '../../../tabs/src/a.ts');
  const blob = link.git('hash-object', '-w', 'target.txt');
  link.git('update-index', '--add', '--cacheinfo', `120000,${blob},packages/patterns/features/2/link`);
  link.git('-c', 'user.name=One', '-c', 'user.email=one@example.com', 'commit', '-q', '-m', 'a link');
  refused(link, /features\/2\/link is not a plain file \(mode 120000\)/);
});

test('a message that may not go out, and another author', () => {
  const said = (message, as) => {
    const one = checkout();
    one.write('packages/patterns/features/2/pattern.html', 'two\n');
    one.commit(message, as);
    return one;
  };
  refused(said('patterns: two\n\nCo-Authored-By: A Tool <tool@example.com>'), /holds a trailer/);
  refused(said('patterns: two\n\nGenerated with a tool'), /holds a trailer/);
  refused(said('patterns: two, as W99 asks'), /holds a private pointer: W99/);
  refused(said('patterns: two', 'Two'), /by another author/);
});

test('built files no full gate passed', () => {
  const rebuilt = added();
  rebuilt.write('packages/tabs/dist/a.min.js', 'built again');
  refused(rebuilt, /packages\/tabs: its dist\/ is not the one the gate passed/);

  const elsewhere = added();
  elsewhere.record('0'.repeat(40));
  refused(elsewhere, /was on 000000000, which HEAD does not stand on/);

  const moved = checkout();
  moved.write('packages/tabs/src/a.ts', 'export const a = 1;\n');
  moved.commit('main moves');
  moved.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  moved.write('packages/patterns/features/2/pattern.html', 'two\n');
  moved.commit('patterns: two');
  refused(moved, /1 file\(s\) outside packages\/patterns\/ changed since the last green gate here: packages\/tabs\/src\/a\.ts/);

  const never = added();
  writeFileSync(recordPath(never.root), 'nothing');
  refused(never, /no green full gate is recorded/);
});
