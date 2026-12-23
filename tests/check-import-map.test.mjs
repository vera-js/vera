/** **`@verajs/check` resolves a page's imports as the browser does**, and its report never answers "fine" for nothing read. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { joined, readImportMap, resolveIn } from '../packages/check/src/import-map.ts';
import { exitCodeOf, plain, printed } from '../packages/check/src/report.ts';

const page = new URL('https://site.test/app/index.html');
const read = (map) => readImportMap(JSON.stringify(map), page);
const at = (map, specifier, from = page) => resolveIn(map, specifier, new URL(from, page))?.href ?? null;

test('names, prefixes, relative addresses and a bare name nothing maps', () => {
  const map = read({ imports: { a: '/a.js', 'a/': '/a/', 'a/b/': '/deep/', '/swap.js': './other.js', off: null } });
  for (const [specifier, want] of [
    ['a', 'https://site.test/a.js'], ['a/x.js', 'https://site.test/a/x.js'], ['a/b/x.js', 'https://site.test/deep/x.js'],
    ['./x.js', 'https://site.test/app/x.js'], ['/swap.js', 'https://site.test/app/other.js'], ['https://cdn.test/x.js', 'https://cdn.test/x.js'],
    ['b', null], ['off', null], ['a/../../up.js', null],
  ]) assert.equal(at(map, specifier), want, specifier);
});

test('an address is read with no base, and a prefix matches only addresses that have folders', () => {
  const map = read({ imports: { 'data:x/': '/data/', 'https://cdn.test/': '/cdn/' } });
  assert.deepEqual([at(map, 'https:foo'), at(map, 'data:x/y'), at(map, 'https://cdn.test/y')], ['https://foo/', 'data:x/y', 'https://site.test/cdn/y']);
});

test('a scope answers first for the modules under it, the longest first, and falls back to the page', () => {
  const map = read({ imports: { a: '/a.js', b: '/b.js' }, scopes: { '/lib/': { a: '/lib-a.js' }, '/lib/in/': { a: '/in-a.js' } } });
  assert.deepEqual([at(map, 'a'), at(map, 'a', '/lib/x.js'), at(map, 'a', '/lib/in/x.js'), at(map, 'b', '/lib/x.js')],
    ['a', 'lib-a', 'in-a', 'b'].map((name) => `https://site.test/${name}.js`));
});

test('a map the browser ignores whole throws, and one bad entry only blocks its own name', () => {
  for (const text of ['{ "imports": { "a": "/a.js" "b": "/b.js" } }', '', '[]', '{"imports":[]}', '{"scopes":{"/x/":1}}', '{"integrity":[]}'])
    assert.throws(() => readImportMap(text, page), /./, text);
  const map = read({ imports: { a: 'bare', b: '/b.js', 'c/': '/c' } });
  assert.deepEqual([at(map, 'a'), at(map, 'b'), at(map, 'c/x')], [null, 'https://site.test/b.js', null]);
});

test('of several maps the first to name something keeps it', () => {
  const map = joined([read({ imports: { a: '/1.js' }, scopes: { '/s/': { a: '/s1.js' } } }), read({ imports: { a: '/2.js', b: '/b.js' }, scopes: { '/s/': { a: '/s2.js', c: '/c.js' } } })]);
  assert.deepEqual([at(map, 'a'), at(map, 'b'), at(map, 'a', '/s/x.js'), at(map, 'c', '/s/x.js')], ['1', 'b', 's1', 'c'].map((name) => `https://site.test/${name}.js`));
});

test('the exit code: an error is 1, a warning 0, and no answer 2', () => {
  const problem = { code: 'check-probe', level: 'error', file: 'b.html', line: 2, column: 1, subject: 's', message: 'Wrong.', fix: 'Mend it.' };
  const report = (problems, read = { pages: 1, modules: 0, lockfile: null }, notRead = [], packages = ['@verajs/core']) => ({ version: '0', problems, packages, read, notRead });
  assert.equal(exitCodeOf(report([problem])), 1);
  assert.equal(exitCodeOf(report([{ ...problem, level: 'warning' }])), 0);
  assert.equal(exitCodeOf(report([])), 0);
  const none = { pages: 0, modules: 0, lockfile: null };
  const unread = [{ file: 'a.html', line: 1, why: 'cut short' }];
  assert.equal(exitCodeOf(report([], { ...none, lockfile: 'package-lock.json' })), 0, 'a lockfile that lists something of ours');
  for (const [empty, why] of [
    [report([], none, [], []), "nothing of Vera's was found"],
    [report([], { ...none, pages: 3, lockfile: 'package-lock.json' }, [], []), "nothing of Vera's was found"],
    [report([], none, unread), 'no page or module could be read'],
    [report([], { ...none, lockfile: 'package-lock.json' }, unread), 'no page or module could be read'],
  ]) {
    assert.equal(exitCodeOf(empty), 2, why);
    assert.ok(printed(empty).endsWith(` No answer: ${why}.`), printed(empty));
  }
  const text = printed(report([problem, { ...problem, file: 'a.html', level: 'warning' }], { pages: 1, modules: 6, lockfile: 'package-lock.json' }, [{ file: 'app.js', line: 40, why: 'options in a spread' }]));
  assert.equal(text, 'a.html:2  warning: Wrong. Mend it. (check-probe)\nb.html:2  Wrong. Mend it. (check-probe)\n1 error, 1 warning. Read: 1 page, 6 modules, package-lock.json. Not read: app.js:40 (options in a spread).');
});

test('a name that would color or rewrite a terminal is printed written out', () => {
  assert.equal(plain('a\u001b[31m\r\u202eb.js é 日本'), 'a\\u001b[31m\\u000d\\u202eb.js é 日本');
  const report = { version: '0', problems: [], packages: ['@verajs/core'], read: { pages: 1, modules: 0, lockfile: null }, notRead: [{ file: 'x\u001b[2J.js', line: 1, why: 'it does not parse: \u0007' }] };
  assert.ok(printed(report).endsWith('Not read: x\\u001b[2J.js:1 (it does not parse: \\u0007).'), printed(report));
});
