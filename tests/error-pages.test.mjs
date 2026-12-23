/**
 * **Every link a production line prints opens a page** (`scripts/error-pages.mjs`). `tests/diagnostics-docs-pages`
 * holds the tables the pages are made from (slugs, one namespace, the address); this holds the pages: one per code,
 * saying what its entry says, inert whatever the text holds, with links that resolve and no request to anywhere, and a
 * script that refuses a folder it did not write.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { errorPage, indexPage, markdownOf, pagesOf, readTables, siteOf } from '../scripts/error-pages.mjs';
import { fsPath } from '../scripts/fs-path.mjs';

const root = fsPath(new URL('../', import.meta.url));
const script = `${root}scripts/error-pages.mjs`;
const tables = readTables();
const site = siteOf(tables);

/** The codes as git and the raw text have them, sharing nothing with the script's own reading. */
const files = execFileSync('git', ['ls-files', 'packages/**/diagnostics.json'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
const current = files.flatMap((file) => [...readFileSync(root + file, 'utf8').matchAll(/^ {6}"code": "([^"]+)",?$/gm)].map(([, code]) => code));
/** And the codes only older releases print, whose pages must stay (`tests/retired-diagnostics.test.mjs` holds the list). */
const retired = [...readFileSync(`${root}scripts/retired-diagnostics.json`, 'utf8').matchAll(/^ {8}"code": "([^"]+)",?$/gm)].map(([, code]) => code);
const codes = [...current, ...retired];

const DECODED = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&amp;': '&' };
const decode = (html) => html.replace(/&(?:lt|gt|quot|#39|amp);/g, (entity) => DECODED[entity]);
/** The body as a reader sees it: every `<` of the text is escaped, so whatever is between `<` and `>` is a tag. */
const textOf = (html) => decode(html.slice(html.indexOf('<body>')).replace(/<[^>]*>/g, ''));
const tagsOf = (html) => html.match(/<[^>]*>/g);
/** One table of one entry, and its page. */
const table = (entry, name = '@verajs/probe') => ({ name, entries: [{ code: 'probe-code', params: [], message: 'a message.', ...entry }] });
const pageOf = (...of) => errorPage(pagesOf(of)[0]);

const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: tmpdir(), encoding: 'utf8', timeout: 60_000 });
const inScratch = (use) => {
  const dir = mkdtempSync(join(tmpdir(), 'vera-error-pages-'));
  try {
    use(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test('every code in every committed diagnostics.json has exactly one page, on disk, and nothing else is written', () => {
  assert.ok(files.length >= 50, `CONTROL: git lists ${files.length} diagnostics.json files`);
  assert.ok(current.length >= 400, `CONTROL: ${current.length} codes were read from them`);
  assert.ok(retired.length >= 2, `CONTROL: ${retired.length} retired codes were read`);
  inScratch((dir) => {
    const { status, stderr } = run('--out', dir);
    assert.equal(status, 0, stderr);
    const written = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).length;
    assert.equal(written, codes.length + 3, 'a page per code, the index, the 404 and the redirects');
    const missing = codes.filter((code) => !existsSync(join(dir, 'e', `${code}.html`)));
    assert.deepEqual(missing, [], 'codes with no page');
  });
});

test('a page says what its entry says: the message, the fix, and the lines as printed', () => {
  let read = 0;
  /** Backticks become code elements, so both sides are compared without them. */
  const bare = (text) => text.replaceAll('`', '');
  for (const { name, entries } of tables)
    for (const { code, message, fix, others = [] } of entries) {
      const html = site.get(`e/${code}.html`);
      const text = bare(textOf(html));
      assert.ok(html.includes(`<title>${code} — `), `${code}: the title names it`);
      const wordings = [{ message, fix }, ...others];
      for (const wording of wordings) {
        assert.ok(text.includes(`What it means\n${bare(wording.message)}\n`), `${code}: its message is on its page`);
        if (wording.fix) assert.ok(text.includes(`How to fix it\n${bare(wording.fix)}\n`), `${code}: its fix is on its page`);
      }
      assert.equal(text.split('How to fix it').length - 1, wordings.filter((wording) => wording.fix).length, `${code}: a fix section exactly where there is a fix`);
      const sentence = bare(fix ? `${message} ${fix}` : message);
      if (name === '@verajs/ssr') {
        assert.ok(text.includes(`[vera] ssr: {subject} — ${sentence} (${code})`), `${code}: ssr's line keeps its words in every build`);
        assert.ok(!text.includes('Production'), `${code}: ssr has no production line of its own`);
      } else if (name === '@verajs/check') {
        assert.ok(text.includes(`{file}:{line}  ${sentence} (${code})`), `${code}: the command's line`);
        assert.ok(!text.includes('Production'), `${code}: a command has no production build`);
      } else {
        assert.ok(text.includes(`[vera] {area}: {subject} — https://verajs.dev/e/${code}\n`), `${code}: the production line`);
        assert.ok(text.includes(`{function}: https://verajs.dev/e/${code}\n`), `${code}: the production error`);
        assert.ok(text.includes(`[vera] {area}: {subject} — ${sentence} (${code})`), `${code}: the development line`);
      }
      read++;
    }
  assert.equal(read, codes.length, 'every entry was compared');
});

test("the JSX compile error's production form is the one llms.txt documents", () => {
  const code = 'jsx-tag-mismatch';
  const documented = `app.jsx:1:15 — https://verajs.dev/e/${code}`;
  assert.ok(readFileSync(`${root}llms.txt`, 'utf8').includes(documented), 'CONTROL: llms.txt shows the form');
  const shown = documented.replace('app.jsx:1:15', '{file}:{line}:{column}');
  assert.ok(textOf(site.get(`e/${code}.html`)).includes(shown), `the page shows ${shown}`);
});

test('a placeholder is marked, code in braces is not, and a nested or bare backtick pair keeps its text', () => {
  const html = pageOf(table({ params: ['key'], message: '`{key}` is not {key}.', fix: "Pass `{ mode: 'open' }`, or `tag`h1``; html`` is {other}." }));
  assert.ok(html.includes('<p><code><var>{key}</var></code> is not <var>{key}</var>.</p>'), 'the message marks both');
  assert.ok(html.includes('<p>Pass <code>{ mode: &#39;open&#39; }</code>, or <code>tag`h1`</code>; html`` is {other}.</p>'), 'the fix keeps its code');
});

test('a code two packages print is one page naming both, with each text where they differ', () => {
  const alike = pagesOf([table({}, '@verajs/one'), table({}, '@verajs/two')]);
  assert.equal(alike.length, 1, 'one page');
  const one = textOf(errorPage(alike[0]));
  assert.ok(one.includes('Printed by @verajs/one and @verajs/two.'), 'it names both');
  assert.equal(one.split('What it means').length - 1, 1, 'the text they share is said once');

  const differ = textOf(pageOf(table({}, '@verajs/one'), table({ message: 'another message.' }, '@verajs/two')));
  assert.ok(differ.includes('Printed by @verajs/one and @verajs/two.'), 'it names both');
  assert.match(differ, /In @verajs\/one\nWhat it means\na message\.\n[^]*In @verajs\/two\nWhat it means\nanother message\.\n/, "each package's own text");
});

test('text holding markup comes out inert, on the page and in the index', () => {
  const hostile = '</p></script></style></title><script>alert(1)</script><img src=x onerror="alert(1)"> \' " & &lt; `</code><b>` ${x}';
  const bad = table({ params: [hostile], message: `${hostile} {key}`, fix: hostile }, hostile);
  /** The same shape in plain words: equal tags mean none came from the text. */
  const plain = 'words `code` words';
  const good = table({ params: [plain], message: `${plain} {key}`, fix: plain }, plain);
  assert.deepEqual(tagsOf(pageOf(bad)), tagsOf(pageOf(good)), 'the page has only the tags the script writes');
  assert.deepEqual(tagsOf(indexPage([bad])), tagsOf(indexPage([good])), 'the index has only the tags the script writes');
  assert.ok(textOf(pageOf(bad)).includes(`[vera] {area}: {subject} — ${hostile} {key} ${hostile} (probe-code)`), 'and the text is all there, as text');
  for (const code of ['../up', 'a/b', '', 'A', '<b>', 'index']) assert.throws(() => pagesOf([table({ code })]), /cannot name a page/, `a code becomes a file name: ${JSON.stringify(code)}`);
});

test('every link resolves to a page written here, and no page asks for anything from anywhere', () => {
  let links = 0;
  const dead = [];
  const requests = [];
  for (const [path, html] of site) {
    for (const [, href] of html.matchAll(/<a [^>]*?href="([^"]*)"/g)) {
      links++;
      /** As a static host answers: a folder's index at its slash, a file without its `.html`. */
      if (!href.startsWith('/') || !site.has(href.endsWith('/') ? `${href.slice(1)}index.html` : `${href.slice(1)}.html`)) dead.push(`${path} → ${href}`);
    }
    /** Tags and the style, not the text: a message may spell `url(` or `src=`. */
    const own = [...tagsOf(html), /<style>([^]*?)<\/style>/.exec(html)[1]].filter((part) => part !== '<link rel="icon" href="data:,">');
    for (const part of own) if (/\ssrc=|srcset=|<link|<iframe|<form|@import|url\(|https?:/i.test(part)) requests.push(`${path}: ${part.slice(0, 80)}`);
    assert.match(html, /http-equiv="Content-Security-Policy" content="default-src 'none';/, `${path}: the browser is told to load nothing`);
  }
  assert.deepEqual(dead, [], 'links that open nothing');
  assert.deepEqual(requests, [], 'parts that would ask for something');
  assert.equal(links, codes.length * 2 + 1, 'the index links to every page, and every page and the 404 back to it');
});

test('the filter keeps the rows holding every word, and hides a package with none', () => {
  const html = indexPage([
    { name: '@verajs/one', entries: [{ code: 'one-a', params: [], message: 'Red apple.' }, { code: 'one-b', params: [], message: 'Green apple.' }] },
    { name: '@verajs/two', entries: [{ code: 'two-a', params: [], message: 'Red brick.' }] },
  ]);
  /** The page's own rows, as the few DOM members the script reads. */
  const sections = [...html.matchAll(/<section>([^]*?)<\/section>/g)].map(([, section]) => {
    const rows = [...section.matchAll(/<li>([^]*?)<\/li>/g)].map(([, row]) => ({ textContent: textOf(`<body>${row}`), hidden: false }));
    return { hidden: false, rows, querySelector: () => ({ textContent: textOf(`<body>${/<h2>([^]*?)<\/h2>/.exec(section)[1]}`) }), querySelectorAll: () => rows };
  });
  let typed;
  const field = { value: '', addEventListener: (_, listener) => { typed = listener; } };
  const byId = { '#filter': field, '#shown': {}, '#search': { hidden: true } };
  runInNewContext(/<script>([^]*?)<\/script>/.exec(html)[1], { document: { querySelector: (id) => byId[id], querySelectorAll: () => sections } });
  const shown = (value) => {
    field.value = value;
    typed();
    assert.deepEqual(sections.map(({ hidden, rows }) => hidden === rows.every((row) => row.hidden)), [true, true], 'a package shows exactly while a row of its does');
    return sections.flatMap(({ rows }) => rows.filter((row) => !row.hidden).map((row) => row.textContent.slice(0, 5)));
  };
  assert.equal(byId['#search'].hidden, false, 'the field shows once it works');
  assert.deepEqual(shown(''), ['one-a', 'one-b', 'two-a'], 'nothing typed shows all');
  assert.deepEqual(shown(' RED  apple '), ['one-a'], 'every word, in any case');
  assert.deepEqual(shown('verajs/two'), ['two-a'], "a package's name");
  assert.deepEqual(shown('nowhere'), [], 'no match');
  assert.equal(byId['#shown'].textContent, '0 shown');
});

test('a code worded two ways with no heading for one is refused, naming it', () => {
  assert.throws(() => pageOf(table({ others: [{ without: ['key'], message: 'other.' }] })), /probe-code has more than one wording, and WHEN has no heading/);
});

test("the index says how a line starts, and does not claim [vera] for a thrown error", () => {
  const text = textOf(site.get('e/index.html'));
  assert.ok(text.includes('Every line Vera prints to the console starts [vera]; an error it throws starts with the function\'s name'), 'both starts are given');
});

test('it refuses a missing --out and a folder it did not write, naming the reason and touching nothing', () => {
  const refused = (args, reason) => {
    const { status, stdout, stderr } = run(...args);
    assert.match(stderr, reason);
    assert.equal(status, 1, 'and it fails');
    assert.equal(stdout, '', 'and says nothing was written');
  };
  refused([], /^error-pages: --out is missing/);
  refused(['--out='], /^error-pages: --out is missing/);
  refused(['--out'], /^error-pages: .*--out/);
  assert.throws(() => siteOf([]), /no diagnostic codes were read/, 'empty tables are not an empty site');

  inScratch((dir) => {
    const FOREIGN = { 'notes.txt': 'mine', 'e/index.html': '<!doctype html><title>mine</title>', 'e/probe-code.html': 'mine', 'e/more.txt': 'mine', '404.html': 'mine', _redirects: '/ /mine 302\n' };
    for (const [path, content] of Object.entries(FOREIGN)) {
      const out = join(dir, path.replace(/\W/g, '-'));
      mkdirSync(join(out, path, '..'), { recursive: true });
      writeFileSync(join(out, path), content);
      const before = readdirSync(out, { recursive: true });
      refused(['--out', out], new RegExp(`holds ${path}, which this script did not write`));
      assert.deepEqual(readdirSync(out, { recursive: true }), before, `${path}: nothing is added`);
      assert.equal(readFileSync(join(out, path), 'utf8'), content, `${path}: it is as it was`);
    }
    refused(['--out', join(dir, 'notes-txt', 'notes.txt')], /is a file; --out names a folder/);
  });
});

/** Cloudflare builds from `wrangler.jsonc` into a folder that starts empty, so the retired codes come from their file (the first test above). */
test('the host is given the folder the build command writes, with its 404 page and its redirect', () => {
  const text = readFileSync(`${root}wrangler.jsonc`, 'utf8');
  const { assets } = JSON.parse(text.slice(text.indexOf('\n{')));
  const [, script, folder] = /build command: node (\S+) --out (\S+)\n/.exec(text);
  assert.equal(script, 'scripts/error-pages.mjs');
  assert.equal(assets.directory, `./${folder}`, 'what is written is what is served');
  assert.match(readFileSync(`${root}.gitignore`, 'utf8'), new RegExp(`^/${folder}/\\r?$`, 'm'), 'and never committed');
  assert.match(text, /npx wrangler@\d+\.\d+\.\d+ deploy/, 'the version that deploys is pinned');
  assert.equal(assets.not_found_handling, '404-page');
  inScratch((dir) => {
    assert.equal(run('--out', dir).status, 0);
    assert.ok(existsSync(join(dir, '404.html')), 'the page not_found_handling serves');
    const rows = readFileSync(join(dir, '_redirects'), 'utf8').trim().split('\n').map((line) => line.split(' '));
    assert.deepEqual(rows, [['/', '/e/', '302']]);
    assert.ok(existsSync(join(dir, rows[0][1], 'index.html')), 'and it leads to a page');
    assert.equal(run('--out', dir).status, 0, 'its own folder is taken again');
  });
});

test('a second run rewrites its own folder and keeps the page of a code since removed', () => {
  inScratch((dir) => {
    const out = join(dir, 'new', 'site');
    assert.equal(run('--out', out).status, 0, 'a folder that does not exist yet is made');
    const index = readFileSync(join(out, 'e', 'index.html'), 'utf8');
    const removed = pageOf(table({ code: 'retired-code' }));
    writeFileSync(join(out, 'e', 'retired-code.html'), removed);
    writeFileSync(join(out, 'e', 'index.html'), index.replace('</main>', 'stale</main>'));
    const { status, stderr } = run('--out', out);
    assert.equal(status, 0, stderr);
    assert.equal(readFileSync(join(out, 'e', 'index.html'), 'utf8'), index, 'its own page is rewritten');
    assert.equal(readFileSync(join(out, 'e', 'retired-code.html'), 'utf8'), removed, 'released bundles still link to it');
  });
});

test('a code only older releases print keeps its page, which says so, and is listed apart', () => {
  const page = (code) => textOf(site.get(`e/${code}.html`));
  assert.ok(page('obsolete-raw-text').includes('\nLast printed by @verajs/renderer 0.3.0; later versions do not print it.\n'));
  assert.ok(page('define-twice').includes('\nPrinted by older versions of several Vera packages.\n'));
  const index = textOf(site.get('e/index.html'));
  const apart = index.slice(index.indexOf('\nNo longer printed\n'));
  assert.deepEqual(codes.filter((code) => apart.includes(`\n${code}`)), retired, 'its section holds the retired codes and no other');
});

test('the Markdown pages hold every code, and say what the HTML pages say', () => {
  const { index, pages } = markdownOf(tables);
  assert.deepEqual([...pages.keys()].sort(), [...codes].sort(), 'a page per code');
  assert.deepEqual([...index.matchAll(/^- \[`([^`]+)`\]\(\/e\/([^)]+)\) — /gm)].map(([, name, to]) => (name === to ? to : `${name} → ${to}`)).sort(), [...codes].sort(), 'the index links to each at /e/<code>');
  /** Letters and digits alone, so neither writer's punctuation counts, and the HTML page's own title and link back are cut. */
  const words = (text) => text.replace(/[^\p{L}\p{N}]/gu, '');
  for (const [code, body] of pages) {
    const html = site.get(`e/${code}.html`);
    assert.equal(words(body.replace(/^`{3,}text$/gm, '')), words(textOf(`<body>${html.slice(html.indexOf('</h1>'), html.indexOf('</main>'))}`)), code);
  }
  assert.throws(() => markdownOf([]), /no diagnostic codes were read/, 'empty tables are not an empty site');
});

/** What each comes out as in Vera CMS was read there: 400 texts of these characters, each page's words as the HTML page has them. */
test('text in the Markdown pages is escaped, never markup', () => {
  const said = (message) => /## What it means\n\n([^]*?)\n\n## How it is printed/.exec(markdownOf([table({ params: ['key'], message })]).pages.get('probe-code'))[1];
  for (const [text, markdown] of [
    ['<script>alert(1)</script> &lt;', '\\<script\\>alert(1)\\</script\\> \\&lt;'],
    ['[x](javascript:a) ![i](b)', '\\[x\\](javascript:a) \\!\\[i\\](b)'],
    ['*em* __s__ ~~g~~ | a \\', '\\*em\\* \\_\\_s\\_\\_ \\~\\~g\\~\\~ \\| a \\\\'],
    ['# head', '\\# head'],
    ['- item', '\\- item'],
    ['1. item', '1\\. item'],
    ['line\n\n- item', 'line - item'],
    ['http://a.b www.a.b me@a.b', 'http\\://a.b www\\.a.b me\\@a.b'],
    ['{key} is `{key}`', '\\{key\\} is `{key}`'],
    ['`tag`h1`` tags', '`` tag`h1` `` tags'],
    ['`a``b`', '`ab`'],
  ])
    assert.equal(said(text), markdown, text);
  const printed = markdownOf([table({ message: 'a ```` b' })]).pages.get('probe-code');
  assert.match(printed, /\n`{5}text\n\[vera\] [^\n]*a `{4} b[^\n]*\n`{5}\n/, 'a printed line cannot close its own block');
});

test('importing the script runs nothing', () => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(new URL('../scripts/error-pages.mjs', import.meta.url).href)}); console.log('imported')`], { encoding: 'utf8', timeout: 60_000 });
  assert.equal(stderr, '');
  assert.equal(stdout, 'imported\n');
  assert.equal(status, 0);
});
