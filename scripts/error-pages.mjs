/**
 * **A page for every diagnostic code, as a static folder.** Production prints a link, `https://verajs.dev/e/<code>`, in
 * place of its words; this writes what those links open, from the committed `packages/**\/diagnostics.json` files
 * (`scripts/sync-diagnostics.mjs` writes those).
 *
 *   node scripts/error-pages.mjs --out <dir>
 *
 * A site with a look of its own takes the same pages as Markdown, from `markdownOf`.
 *
 * It writes `<dir>/e/<code>.html` per code, `<dir>/e/index.html`, an index by package, `<dir>/404.html`, and `<dir>/_redirects`,
 * the host's own list. `<dir>` is the site's root (`wrangler.jsonc` names it for Cloudflare): the links are root-absolute, so a local look needs a static server that serves `/e/<code>` from
 * `<code>.html`, as static hosts do. A file per code, not a folder: Cloudflare answers the printed address from a file,
 * and sends a reader on to `/e/<code>/` where it is a folder's index (its html-handling page, read 2026-12-23).
 *
 * **A released code keeps its page.** A released bundle links to its codes for good, so a code since removed from the
 * tables is read from `scripts/retired-diagnostics.json`, and the page an earlier run left is never deleted. It writes only into a new or empty folder, or one holding nothing but its
 * own pages.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { DOCS, diagnostic, misuse } from '../packages/shared-utils/src/diagnostic.ts';
import { comparable, fsPath, posix } from './fs-path.mjs';
import { packageFiles, ROOT } from './packages.mjs';
import { RETIRED } from './retired-diagnostics.mjs';

/** The address the bundles print, and its path: `/e/`, the pages' folder. */
const url = new URL(DOCS);
const BASE = url.pathname;
const FOLDER = BASE.slice(1, -1);
const SLUG = '[a-z][a-z0-9-]*';
/** The start of every page written here, and how a later run knows a file as its own. */
const HEAD = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="generator" content="Vera error pages">\n';

/**
 * One package's published diagnostics.
 *
 * @typedef {import('./diagnostic-entries.mjs').Entry} Entry
 * @typedef {{ name: string, shared?: boolean, last?: string, entries: Entry[] }} Table `shared`: codes several packages
 *   print. `last`: the table is of codes no longer printed, last in this release
 * @typedef {Entry & { packages: Table[] }} Text One wording of a code, and the packages that print it
 * @typedef {{ code: string, texts: Text[] }} Page
 */

/**
 * Every committed table, then the codes no longer printed. shared-utils is private and inlined, so its name means nothing to a reader: its codes are the
 * ones more than one package prints.
 *
 * @returns {Table[]}
 */
export const readTables = (root = ROOT) => [
  ...packageFiles('diagnostics.json', root).map((file) => {
    const dir = dirname(file);
    return {
      name: JSON.parse(readFileSync(`${root}${dir}/package.json`, 'utf8')).name,
      shared: dir === 'packages/shared-utils',
      entries: JSON.parse(readFileSync(root + file, 'utf8')).entries,
    };
  }),
  ...JSON.parse(readFileSync(root + RETIRED, 'utf8')),
];

/**
 * One page per code, sorted; packages that word a code alike share a text. A code becomes a folder name here, so one
 * that is not a slug is refused rather than written.
 *
 * @param {Table[]} tables
 * @returns {Page[]}
 */
export const pagesOf = (tables) => {
  const pages = new Map();
  for (const table of tables)
    for (const { code, params, message, fix, others = [] } of table.entries) {
      /** `index` would take the place of the index. */
      if (code === 'index' || !new RegExp(`^${SLUG}$`).test(code)) throw new Error(`${table.name}: ${JSON.stringify(code)} cannot name a page`);
      if (!pages.has(code)) pages.set(code, { code, texts: [] });
      const { texts } = pages.get(code);
      const same = texts.find((text) => isDeepStrictEqual([text.message, text.fix, text.others], [message, fix, others]));
      if (same) same.packages.push(table);
      else texts.push({ code, params, message, fix, others, packages: [table] });
    }
  return [...pages.values()].sort((a, b) => (a.code < b.code ? -1 : 1));
};

/**
 * A page's words before they are written as HTML or Markdown, so the two say the same.
 *
 * @typedef {string | { code: Inline[] } | { placeholder: string } | { to: string, inside: Inline[] }} Inline
 *   `to`: a link to that code's page, or to the index when empty
 * @typedef {{ heading: Inline[], level: number } | { say: Inline[] } | { lines: { when: string, line: Inline[] }[] }
 *   | { list: { code: string, message: Inline[] }[] } | { section: Block[] }} Block
 */

const code = (...parts) => ({ code: parts });

/** The text with each placeholder marked. Only a parameter's name is one: `{ mode: 'open' }` is the author's code. */
const withPlaceholders = (text, params) =>
  text
    .split(/(\{[^{}]+\})/)
    .filter(Boolean)
    .map((part) => (part.startsWith('{') && params.includes(part.slice(1, -1)) ? { placeholder: part } : part));

/**
 * A backticked part: `code`, or a tagged template holding its own pair (`` `tag`h1`` ``). A span neither starts nor ends
 * with a space, so the bare pair in "html`` — rendered as text" is left as written.
 */
const CODE_SPAN = /`(\w+`[^`\s]*`|(?! )[^`]+(?<! ))`/;
const sentence = (text, params) =>
  text.split(CODE_SPAN).flatMap((part, i) => (i % 2 ? code(...withPlaceholders(part, params)) : withPlaceholders(part, params)));

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** @type {(parts: Inline[]) => string} */
const inlineHtml = (parts) =>
  parts
    .map((part) => {
      if (typeof part === 'string') return escapeHtml(part);
      if (part.code) return `<code>${inlineHtml(part.code)}</code>`;
      if (part.placeholder) return `<var>${escapeHtml(part.placeholder)}</var>`;
      return `<a href="${BASE}${part.to}">${inlineHtml(part.inside)}</a>`;
    })
    .join('');

/** @type {(blocks: Block[]) => string} */
const htmlOf = (blocks) =>
  blocks
    .map((block) => {
      if (block.heading) return `<h${block.level}>${inlineHtml(block.heading)}</h${block.level}>`;
      if (block.say) return `<p>${inlineHtml(block.say)}</p>`;
      if (block.lines) return `<dl>\n${block.lines.map(({ when, line }) => `<dt>${when}</dt>\n<dd><pre>${inlineHtml(line)}</pre></dd>`).join('\n')}\n</dl>`;
      if (block.list) return `<ul>\n${block.list.map((row) => `<li>${inlineHtml([linkTo(row.code)])}<br>${inlineHtml(row.message)}</li>`).join('\n')}\n</ul>`;
      return `<section>\n${htmlOf(block.section)}\n</section>`;
    })
    .join('\n');
const linkTo = (to) => ({ to, inside: [code(to)] });

const plainOf = (parts) => parts.map((part) => (typeof part === 'string' ? part : (part.placeholder ?? plainOf(part.code ?? part.inside)))).join('');
/** One more backtick than the longest run inside, so nothing in the text closes it. */
const fenceFor = (text, least) => '`'.repeat(Math.max(least, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)));

/**
 * Text as Markdown that reads as that text: what could open markup is escaped, and so are what starts a list or a
 * heading's underline at the head of a line and the parts an address is linked by. A line break is a space, as it is in
 * the HTML.
 */
const escapeMarkdown = (text) =>
  text
    .replace(/\s+/g, ' ')
    .replace(/[\\`*_[\]<>#{}|~&!]/g, '\\$&')
    .replace(/:(?=\/\/)|(?<=\bwww)\.|@/gi, '\\$&')
    .replace(/^(\s*)([-+=])/, '$1\\$2')
    .replace(/^(\s*\d+)([.)])/, '$1\\$2');

/** Code beside code is one span: two would meet at their backticks and read as neither. */
const joined = (parts) =>
  parts.reduce((all, part) => {
    const before = all.at(-1);
    return part.code && before?.code ? [...all.slice(0, -1), code(...before.code, ...part.code)] : [...all, part];
  }, []);

/** @type {(parts: Inline[]) => string} */
const inlineMarkdown = (parts) =>
  joined(parts)
    .map((part) => {
      if (part.to !== undefined) return `[${inlineMarkdown(part.inside)}](${BASE}${part.to})`;
      if (!part.code) return escapeMarkdown(part.placeholder ?? part);
      const text = plainOf(part.code);
      const fence = fenceFor(text, 1);
      const gap = /^`|`$/.test(text) ? ' ' : '';
      return fence + gap + text + gap + fence;
    })
    .join('');

/** @type {(blocks: Block[]) => string} */
const markdownFrom = (blocks) =>
  blocks
    .map((block) => {
      if (block.heading) return `${'#'.repeat(block.level)} ${inlineMarkdown(block.heading)}`;
      if (block.say) return inlineMarkdown(block.say);
      if (block.list) return block.list.map((row) => `- ${inlineMarkdown([linkTo(row.code), ' — ', ...row.message])}`).join('\n');
      if (block.section) return markdownFrom(block.section);
      return block.lines
        .map(({ when, line }) => {
          const text = plainOf(line);
          const fence = fenceFor(text, 3);
          return `${when}:\n\n${fence}text\n${text}\n${fence}`;
        })
        .join('\n\n');
    })
    .join('\n\n');

/** What a formatter writes in development. It reads the bundler's `__DEV__` constant, which source run by Node lacks. */
const inDevelopment = (write) => {
  const before = globalThis.__DEV__;
  globalThis.__DEV__ = true;
  try {
    return write();
  } finally {
    globalThis.__DEV__ = before;
  }
};
/** A JSX compile error leads with its position (`coded` in packages/jsx, which prints no `[vera]`). */
const compiled = (code, prose) => `{file}:{line}:{column} — ${prose ? `${prose.filter(Boolean).join(' ')} (${code})` : DOCS + code}`;
const LINE_PARAMS = ['area', 'subject', 'function', 'file', 'line', 'column'];

/**
 * The lines a code is printed as, from the formatters the bundles use. The tables do not say whether a code is printed
 * or thrown, so both are given, each under its condition.
 *
 * @param {Text} text
 * @returns {[when: string, line: string][]}
 */
const linesOf = ({ code, message, fix, packages }) =>
  inDevelopment(() => {
    const prose = [message, fix];
    const names = packages.map(({ name }) => name);
    /** ssr keeps its words in every build: a server's log is read by the person who can fix it. */
    if (names.every((name) => name === '@verajs/ssr'))
      return [
        ['Every build, if printed to the console', diagnostic('ssr', '{subject}', code, prose)],
        ['Every build, if thrown as an error', misuse('ssr', code, prose)],
      ];
    if (names.every((name) => name === '@verajs/check')) return [['Printed by vera-check', `{file}:{line}  ${message} ${fix} (${code})`]];
    const jsx = names.includes('@verajs/jsx');
    return [
      ['Production, if printed to the console', diagnostic('{area}', '{subject}', code)],
      ['Production, if thrown as an error', misuse('{function}', code)],
      ...(jsx ? [['Production, if a JSX compile error', compiled(code)]] : []),
      ['Development, if printed to the console', diagnostic('{area}', '{subject}', code, prose)],
      ['Development, if thrown as an error', misuse('{function}', code, prose)],
      ...(jsx ? [['Development, if a JSX compile error', compiled(code, prose)]] : []),
    ];
  });

const STYLE = `
:root { color-scheme: light dark; font: 100%/1.6 system-ui, sans-serif; }
body { max-width: 46rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; overflow-wrap: anywhere; }
h1 { font-size: 1.6rem; line-height: 1.25; }
h2 { font-size: 1.2rem; margin-top: 2rem; }
h3 { font-size: 1rem; }
code, pre, var { font-family: ui-monospace, Consolas, monospace; }
code, pre { font-size: 0.925em; }
h1 code { font-size: inherit; }
var { font-style: italic; }
pre { white-space: pre-wrap; margin: 0; padding: 0.75rem; border: 1px solid GrayText; border-radius: 0.375rem; }
dt { margin: 1rem 0 0.25rem; }
dd { margin: 0; }
ul { padding: 0; list-style: none; }
li { margin: 0.75rem 0; }
input { font: inherit; box-sizing: border-box; width: 100%; padding: 0.5rem; }
:focus-visible { outline: 3px solid; outline-offset: 2px; }
`;

/**
 * The document around a page. The policy makes "asks for nothing" the browser's rule, not only the markup's, and the
 * empty icon stops the request a browser makes for one unasked.
 */
const documentOf = (title, body, script = '') => `${HEAD}<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline';${script && " script-src 'unsafe-inline';"} base-uri 'none'; form-action 'none'">
<title>${escapeHtml(title)}</title>
<link rel="icon" href="data:,">
<style>${STYLE}</style>
</head>
<body>
${body}
${script && `<script>${script}</script>\n`}</body>
</html>
`;

const nameOf = ({ name, shared }) => (shared ? 'several Vera packages' : code(name));
const listOf = (packages) => new Intl.ListFormat('en').formatToParts(packages.map((_, i) => `${i}`)).map(({ type, value }) => (type === 'element' ? nameOf(packages[value]) : value));

/**
 * When each wording of a code is said, for a reader: the parameters it turns on are the table's own names
 * (`declined`), and some never appear in the text. Keyed by code, then by the parameters left out ('' for the entry's
 * own wording).
 */
const WHEN = {
  'fetch-not-html': { '': 'When the answer says a type', type: 'When the answer says none' },
  'motion-bad-unit': { '': 'When the property takes units', takes: 'When the property takes no unit' },
  'motion-no-such-key': { '': 'When a known key is close to the one written', meant: 'When no known key is close to the one written' },
  'motion-option-unusable': { '': 'When the option has a default', fallback: 'When the option has no default' },
  'router-init-option': { '': 'When the option is any other name', known: 'When the option is `routes`' },
  'router-no-outlet': { '': 'When the outlet is looked for by name', view: 'When the router was given its root outlet as an element' },
  'shadow-option': { '': 'When the value names a mode', platform: 'When the value names no mode' },
  'ssr-timeout': { '': 'When the page was still waiting for an element to be defined', waitingOn: 'When it was waiting for something else' },
  'unknown-action': { '': 'When other actions are registered', known: 'When no action is registered' },
  'unknown-directive': { '': 'When a directive loader is wired', declined: 'When no directive loader is wired' },
  'wire-directive-value': { '': 'When it is a directive of the kernel', kernel: 'When it is any other' },
};
const whenOf = (code, without) => {
  const when = WHEN[code]?.[without.join()];
  if (!when) throw new Error(`${code} has more than one wording, and WHEN has no heading for the one without [${without}]`);
  return when;
};

const wordingBlocks = ({ message, fix }, params, level) => [
  { heading: ['What it means'], level },
  { say: sentence(message, params) },
  ...(fix ? [{ heading: ['How to fix it'], level }, { say: sentence(fix, params) }] : []),
];

const textBlocks = (text, level) => {
  const { code: of, params, others } = text;
  const lines = linesOf(text).map(([when, line]) => ({ when, line: withPlaceholders(line, [...params, ...LINE_PARAMS]) }));
  return [
    ...(others.length
      ? [{ without: [], ...text }, ...others].flatMap((wording) => [{ heading: sentence(whenOf(of, wording.without), []), level }, ...wordingBlocks(wording, params, level + 1)])
      : wordingBlocks(text, params, level)),
    { heading: ['How it is printed'], level },
    ...(others.length ? [{ say: ['With the first wording above:'] }] : []),
    { lines },
    ...(lines[0].when.startsWith('Production') ? [{ say: ['Some production lines carry the code alone, without the link.'] }] : []),
  ];
};

/** Who prints it, or the last version that did: a shared code was in several packages, each at its own version. */
const printedBy = (packages) => {
  const { last, shared } = packages[0];
  if (!last) return { say: ['Printed by ', ...listOf(packages), '.'] };
  return { say: shared ? ['Printed by older versions of ', nameOf(packages[0]), '.'] : ['Last printed by ', nameOf(packages[0]), ` ${last}; later versions do not print it.`] };
};

/** @type {(page: Page) => Block[]} */
const pageBlocks = ({ texts }) => [
  printedBy(texts.flatMap(({ packages }) => packages)),
  ...(texts.length === 1
    ? textBlocks(texts[0], 2)
    : texts.map((text) => ({ section: [{ heading: ['In ', ...listOf(text.packages)], level: 2 }, ...textBlocks(text, 3)] }))),
  { say: ['A name in ', { placeholder: '{braces}' }, ' stands for a value filled in when the line is printed.'] },
];

/**
 * One code's page.
 *
 * @param {Page} page
 * @returns {string}
 */
export const errorPage = (page) =>
  documentOf(
    `${page.code} — Vera diagnostics`,
    `<nav>${inlineHtml([{ to: '', inside: ['All diagnostic codes'] }])}</nav>
<main>
<h1><code>${page.code}</code></h1>
${htmlOf(pageBlocks(page))}
</main>`,
  );

/**
 * The index's filter: a row stays while its package, code and message hold every word typed. The field is hidden until
 * this runs, so a page without scripts shows the whole list and no dead control. It reads the field once at the start
 * too, since a browser may restore what was typed when the reader comes back.
 */
const FILTER = `
const field = document.querySelector('#filter');
const shown = document.querySelector('#shown');
const groups = [...document.querySelectorAll('section')].map((section) => {
  const name = section.querySelector('h2').textContent;
  return { section, rows: [...section.querySelectorAll('li')].map((row) => ({ row, text: (name + ' ' + row.textContent).toLowerCase() })) };
});
const apply = () => {
  const words = field.value.toLowerCase().split(/\\s+/);
  let count = 0;
  for (const { section, rows } of groups) {
    let any = false;
    for (const { row, text } of rows) {
      row.hidden = !words.every((word) => text.includes(word));
      if (!row.hidden) { any = true; count++; }
    }
    section.hidden = !any;
  }
  shown.textContent = count + ' shown';
};
field.addEventListener('input', apply);
document.querySelector('#search').hidden = false;
apply();
`;

/** The index's words: how a line starts, then every code under each package that prints it, the retired ones last. */
const indexBlocks = (tables) => {
  const rowsOf = (entries) => entries.map(({ code: of, params, message }) => ({ code: of, message: sentence(message, params) }));
  const retired = tables.filter(({ last }) => last).flatMap(({ entries }) => entries);
  const groups = [
    ...tables
      .filter(({ entries, last }) => entries.length && !last)
      .map((table) => ({ heading: [table.shared ? 'Shared by several packages' : nameOf(table)], entries: table.entries })),
    ...(retired.length ? [{ heading: ['No longer printed'], entries: retired }] : []),
  ];
  return {
    opening: [
      {
        say: [
          'Every line Vera prints to the console starts ',
          code('[vera]'),
          `; an error it throws starts with the function's name, or the place in the file. Almost all of them carry a code. There are ${pagesOf(tables).length} codes, by package.`,
        ],
      },
    ],
    groups: groups.map(({ heading, entries }) => ({ section: [{ heading, level: 2 }, { list: rowsOf(entries) }] })),
  };
};

/**
 * The index: every code under each package that prints it.
 *
 * @param {Table[]} tables
 * @returns {string}
 */
export const indexPage = (tables) => {
  const { opening, groups } = indexBlocks(tables);
  return documentOf(
    'Vera diagnostic codes',
    `<main>
<h1>Vera diagnostic codes</h1>
${htmlOf(opening)}
<div id="search" role="search" hidden>
<label for="filter">Filter by package, code or words</label>
<input id="filter" type="search" autocomplete="off" spellcheck="false">
<p id="shown" role="status"></p>
</div>
${htmlOf(groups)}
</main>`,
    FILTER,
  );
};

/**
 * What a host serves, with a 404, for an address nothing is at: a code mistyped, or one from a version newer than the
 * site. At the root, since the nearest one answers for every folder.
 */
const notFoundPage = () =>
  documentOf(
    'Nothing is here — Vera',
    `<main>
<h1>Nothing is at this address</h1>
${htmlOf([{ say: ['If a message in the console sent you here, its code is the last part of the address, and stands in brackets at the end of the message. ', { to: '', inside: ['All diagnostic codes'] }, ' lists the ones this site knows.'] }])}
</main>`,
  );

/** `tables`, refused when no code was read: an empty site would take every page down. */
const somePages = (tables) => {
  const pages = pagesOf(tables);
  if (pages.length === 0) throw new Error('no diagnostic codes were read, so there is nothing to write');
  return pages;
};

/**
 * The same pages as Markdown, for a site that brings its own look: each body starts below the page's title, which is
 * the code itself.
 *
 * @param {Table[]} tables
 * @returns {{ index: string, pages: Map<string, string> }} `pages`: code → body
 */
export const markdownOf = (tables) => {
  const pages = somePages(tables);
  const { opening, groups } = indexBlocks(tables);
  return { index: `${markdownFrom([...opening, ...groups])}\n`, pages: new Map(pages.map((page) => [page.code, `${markdownFrom(pageBlocks(page))}\n`])) };
};

/**
 * The whole site: path under the target folder → HTML.
 *
 * @param {Table[]} tables
 * @returns {Map<string, string>}
 */
export const siteOf = (tables) => {
  const pages = somePages(tables);
  return new Map([['404.html', notFoundPage()], [`${FOLDER}/index.html`, indexPage(tables)], ...pages.map((page) => [`${FOLDER}/${page.code}.html`, errorPage(page)])]);
};

const OWN_FILE = new RegExp(`^(404|${FOLDER}/${SLUG})\\.html$`);
/** The site's root goes to the index until the docs take that address: 302, so no browser remembers it. */
const REDIRECTS = `/ ${BASE} 302\n`;
/** @type {(path: string, content: string) => boolean} */
const isOwn = (path, content) => (path === '_redirects' ? content === REDIRECTS : OWN_FILE.test(path) && content.startsWith(HEAD));
/**
 * The first thing under `dir` this script did not write, or undefined. A link counts as foreign, so no page is written
 * through one. The top level is read first: a wrong folder is refused without walking it.
 */
const foreignIn = (dir, under = '') => {
  const folders = [];
  for (const entry of readdirSync(join(dir, under), { withFileTypes: true })) {
    const path = under ? `${under}/${entry.name}` : entry.name;
    if (entry.isDirectory() && path === FOLDER) folders.push(path);
    else if (!(entry.isFile() && isOwn(path, readFileSync(join(dir, path), 'utf8')))) return path;
  }
  for (const folder of folders) {
    const found = foreignIn(dir, folder);
    if (found) return found;
  }
  return undefined;
};

/** Throws, naming the reason, unless `dir` is new, empty, or holds only pages written here. */
const checkTarget = (dir) => {
  if (!existsSync(dir)) return;
  if (!statSync(dir).isDirectory()) throw new Error(`${posix(dir)} is a file; --out names a folder`);
  const foreign = foreignIn(dir);
  if (foreign) throw new Error(`${posix(dir)} holds ${foreign}, which this script did not write; give --out a new or empty folder`);
};

const main = () => {
  const { out } = parseArgs({ options: { out: { type: 'string' } } }).values;
  if (!out) throw new Error('--out is missing: node scripts/error-pages.mjs --out <dir>');
  checkTarget(out);
  const site = siteOf(readTables());
  for (const [path, html] of site) {
    mkdirSync(join(out, dirname(path)), { recursive: true });
    writeFileSync(join(out, path), html);
  }
  writeFileSync(join(out, '_redirects'), REDIRECTS);
  console.log(`wrote ${site.size - 2} pages and their index under ${posix(join(out, FOLDER))}, and 404.html and _redirects beside it`);
};

if (comparable(fsPath(import.meta.url)) === comparable(process.argv[1] ?? '')) {
  try {
    main();
  } catch (error) {
    console.error(`error-pages: ${error.message}`);
    process.exitCode = 1;
  }
}
