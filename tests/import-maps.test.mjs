/**
 * Every import map on every page parses, and covers what that page imports.
 *
 * Buildless is a first-class consumption mode, and an import map is the whole of its wiring — so a
 * missing entry or a stray comma is the difference between a working page and a blank one. The
 * failure is also unusually bad to diagnose: a malformed map makes the browser ignore it entirely,
 * every bare specifier fails to resolve, and what surfaces is a test timing out on markup that never
 * appeared.
 *
 * This was written after a scripted edit added an entry without its comma and the only signal was
 * exactly that timeout. A JSON parse is cheaper than reading a stack trace.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fsPath } from '../scripts/fs-path.mjs';

const root = fsPath(new URL('..', import.meta.url));
const pages = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== 'node_modules' && entry !== 'dist') walk(full);
    } else if (entry.endsWith('.html')) pages.push(full);
  }
};
walk(join(root, 'examples'));
walk(join(root, 'tests/browser/fixtures'));

const MAP = /<script type=["']importmap["']>([\s\S]*?)<\/script>/;

/**
 * **A map a page writes at runtime is read too** (2026-12-05). The motion showcase chooses its bundles before any module
 * resolves (production by default, `?dev` for development), so its map is built by a script, not written as a literal
 * `<script type="importmap">`, and this file skipped such a page without a word: a renamed bundle passed the node layer.
 * Such a page names each entry as `'<specifier>': at('<package>', '<file>')`, and `at` is the one formula below, checked
 * against the page's own text so the two cannot drift. Both of its maps are read, the development one and the minified one.
 */
const AT = "const at = (pkg, file) => `/packages/${pkg}/dist/${dev ? `development/${file}.js` : `${file}.min.js`}`;";
const RUNTIME = /map\.type = 'importmap'/;
const ENTRY = /'(@[a-z-]+\/[a-z/-]+)':\s*at\('([a-z/-]+)',\s*'([a-z0-9-]+)'\)/g;

/** Every import map a page resolves through, as JSON text: the literal one, or the two a runtime page can write. */
const mapsOf = (text) => {
  const found = MAP.exec(text);
  if (found) return [found[1]];
  if (!RUNTIME.test(text)) return [];
  const entries = [...text.matchAll(ENTRY)];
  return [false, true].map((dev) => JSON.stringify({
    imports: Object.fromEntries(entries.map(([, specifier, pkg, file]) =>
      [specifier, `/packages/${pkg}/dist/${dev ? `development/${file}.js` : `${file}.min.js`}`])),
  }));
};

test('a page that writes its map at runtime is read, by the one formula, with every entry', () => {
  const runtime = pages.filter((page) => RUNTIME.test(readFileSync(page, 'utf8')));
  /** A floor, so this check cannot pass by finding none: the motion showcase and its no-driver frame. */
  assert.ok(runtime.length >= 2, `expected the runtime-map pages, found ${runtime.length}`);
  for (const page of runtime) {
    const text = readFileSync(page, 'utf8');
    assert.ok(text.includes(AT), `${relative(root, page)}: its at() is not the formula this guard reads`);
    const entries = [...text.matchAll(ENTRY)].length;
    const written = (text.match(/'@[a-z-]+\/[a-z/-]+':/g) ?? []).length;
    assert.ok(entries > 0 && entries === written, `${relative(root, page)}: ${entries} entries read of ${written} written`);
  }
});

test('every import map is valid JSON', () => {
  assert.ok(pages.length > 4, `expected to find the pages, found ${pages.length}`);
  const problems = [];
  for (const page of pages)
    for (const map of mapsOf(readFileSync(page, 'utf8'))) {
      try {
        JSON.parse(map);
      } catch (error) {
        problems.push(`${relative(root, page)}: ${error.message.slice(0, 70)}`);
      }
    }
  assert.deepEqual(problems, [], `\n  ${problems.join('\n  ')}`);
});

/**
 * Every `@verajs` specifier that will be resolved against a page's map — **including the ones in the
 * modules it loads.**
 *
 * Reading only the page's own text checked almost nothing: `examples/cdn-js/index.html` is the main
 * buildless example and its scripts live in `src/`, so the page contains no `from '@verajs/core'` at
 * all and renaming that map entry broke nothing this file could see. Verified by doing exactly that
 * — the guard passed. A map is resolved for the whole module graph a page loads, so the graph is
 * what has to be checked.
 *
 * Local relative imports are followed; a bare specifier is the thing being checked and is where the
 * walk stops.
 */
/**
 * **A bundle's code without its comment lines** (2026-12-05). A development bundle keeps its doc comments, and one in the
 * directives kernel shows ``import('@verajs/motion')`` as an example: read as text, it was a page loading `@verajs/motion`.
 * Only whole comment LINES are dropped (a doc block from its opening line to its close, and a line that is only a `//`
 * comment), so nothing inside a string or after code on the same line is ever cut. Minified bundles have none.
 */
const codeOf = (source) => {
  const kept = [];
  let open = false;
  for (const line of source.split('\n')) {
    const text = line.trim();
    /** Inside a block: the line is dropped, and the block ends on a line that ENDS with its close. */
    if (open) {
      if (text.endsWith('*/')) open = false;
      continue;
    }
    /** A whole-line block: opened at the line's start and closed only at its end, with no close in between. */
    if (text.startsWith('/*') && text.endsWith('*/') && text.indexOf('*/') === text.length - 2) continue;
    /** A block opened at the line's start and not closed on it: dropped until its closing line. */
    if (text.startsWith('/*') && !text.includes('*/')) {
      open = true;
      continue;
    }
    if (text.startsWith('//')) continue;
    kept.push(line);
  }
  return kept.join('\n');
};

const specifiersReachableFrom = (page, text, map = {}) => {
  const specifiers = new Set();
  const seen = new Set();
  const visit = (file, source) => {
    if (seen.has(file)) return;
    seen.add(file);
    const bare = new Set();
    /** `\s*`, not a literal space: production bundles are minified — `from"@verajs/core"` — and
     *  the spaced pattern read every dist file as importing nothing. That held this test blind
     *  while a page loaded `@vera-components/select`, whose bundle keeps five workspace deps external, with a
     *  map covering three: the page died on load and this guard passed. */
    for (const [, specifier] of source.matchAll(/from\s*['"](@verajs\/[a-z/-]+)['"]/g)) bare.add(specifier);
    /** `import '@verajs/x'` and `import './y.js'` — a side-effect import resolves through the map too. */
    for (const [, specifier] of source.matchAll(/import\s*['"](@verajs\/[a-z/-]+)['"]/g)) bare.add(specifier);
    /** And `await import('@verajs/x')` — the DYNAMIC spelling, which is how both broken example
     *  pages actually loaded their component: a page can be dead on arrival through an import the
     *  static patterns never see. */
    for (const [, specifier] of source.matchAll(/import\s*\(\s*['"](@verajs\/[a-z/-]+)['"]\s*\)/g)) bare.add(specifier);
    for (const specifier of bare) {
      specifiers.add(specifier);
      /**
       * FOLLOW the map into the bundle. A production bundle is a module like any other: what it
       * keeps external resolves against the SAME map as the page's own imports, so its bare
       * specifiers are part of the graph this function promises to walk. Stopping at the page's
       * own level is how `@vera-components/select`'s externals went unchecked.
       */
      const target = map[specifier];
      if (typeof target === 'string' && target.startsWith('/')) {
        const resolved = join(root, target);
        if (existsSync(resolved) && statSync(resolved).isFile()) visit(resolved, codeOf(readFileSync(resolved, 'utf8')));
      }
    }
    const locals = [
      ...[...source.matchAll(/from ['"](\.[^'"]+)['"]/g)].map(([, path]) => path),
      ...[...source.matchAll(/<script[^>]+type=["']module["'][^>]+src=["']([^"']+)["']/g)].map(([, path]) => path),
      ...[...source.matchAll(/<script[^>]+src=["']([^"']+)["'][^>]*type=["']module["']/g)].map(([, path]) => path),
    ];
    for (const path of locals) {
      if (/^https?:/.test(path)) continue;
      const resolved = join(dirname(file), path);
      if (existsSync(resolved) && statSync(resolved).isFile()) visit(resolved, readFileSync(resolved, 'utf8'));
    }
  };
  visit(page, text);
  return specifiers;
};

test('every @verajs specifier a page loads has an entry', () => {
  const problems = [];
  let checked = 0;
  for (const page of pages) {
    const text = readFileSync(page, 'utf8');
    for (const map of mapsOf(text)) {
      let declared;
      let imports;
      try {
        imports = JSON.parse(map).imports ?? {};
        declared = new Set(Object.keys(imports));
      } catch {
        continue; // the parse test above owns this failure
      }
      for (const specifier of specifiersReachableFrom(page, text, imports)) {
        checked++;
        if (!declared.has(specifier))
          problems.push(`${relative(root, page)}: loads ${specifier}, which its import map does not declare`);
      }
    }
  }
  assert.deepEqual(problems, [], `\n  ${problems.join('\n  ')}`);
  /**
   * A walk that reaches nothing would pass silently — which is exactly the bug this test had — so
   * the case that exposed it is asserted by name rather than by a count. `examples/cdn-js` is the
   * main buildless example, its page contains no `@verajs` import of its own, and `@verajs/core` is
   * only reachable through the module it loads.
   */
  const buildless = pages.find((page) => page.endsWith(join('examples', 'cdn-js', 'index.html')));
  assert.ok(buildless, 'the buildless example is among the pages');
  const reachable = specifiersReachableFrom(buildless, readFileSync(buildless, 'utf8'));
  assert.ok(reachable.has('@verajs/core'), 'the walk reaches through <script src> into the module graph');
  assert.ok(checked > 10, `only ${checked} specifiers were reachable across ${pages.length} pages`);
  /** CONTROL for codeOf: a doc comment's example import is not an import, and a real one on a code line still is. */
  const sample = "/**\n * import('@verajs/motion').then(m => m)\n */\n/*#__PURE__*/ x(); import('@verajs/kept');\n/** one line */\nexport { y } from '@verajs/core';";
  const code = codeOf(sample);
  assert.deepEqual([/@verajs\/motion/.test(code), /@verajs\/kept/.test(code), /from '@verajs\/core'/.test(code)], [false, true, true],
    'codeOf drops whole comment lines only: a comment followed by code on its line is kept');
});

/** And an entry must point at a file this repo builds, when it points into this repo at all. */
test('local import-map targets exist', () => {
  const problems = [];
  for (const page of pages)
    for (const map of mapsOf(readFileSync(page, 'utf8'))) {
      let imports;
      try {
        imports = JSON.parse(map).imports ?? {};
      } catch {
        continue;
      }
      for (const [specifier, target] of Object.entries(imports)) {
        if (!target.startsWith('/packages/')) continue;
        try {
          statSync(join(root, target.slice(1)));
        } catch {
          problems.push(`${relative(root, page)}: ${specifier} -> ${target} does not exist`);
        }
      }
    }
  assert.deepEqual(problems, [], `\n  ${problems.join('\n  ')}\n  (run \`npm run build\` first)`);
});
