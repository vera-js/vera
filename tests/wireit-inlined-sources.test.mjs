/**
 * **A bundle that inlines another package's source rebuilds when that source changes.**
 *
 * A build resolves a workspace import through the root tsconfig's `paths`, to the other package's `src`, and rollup
 * inlines it unless the config keeps it external. wireit decides whether to rebuild from the script's `files` and
 * `dependencies` only, so a bundle whose script lists neither the inlined package's files nor a dependency on its
 * build is served from wireit's cache after that package changes: stale until a clean build. Select's window bundle
 * inlined the `virtual-range` hook that way (its source map lists the hook's `virtual-range.ts`) and no
 * select script saw it.
 *
 * The rows read the real build: each package's `rollup.config.js`, loaded in each mode a script builds (`MODE` and the
 * package's directory, as wireit runs it), gives the entries and what stays external. From each entry, imports are
 * parsed by TypeScript (so a specifier in a comment, a string or a diagnostic's text is never an import) and resolved by
 * TypeScript with the package's own tsconfig, as the build resolves them; a type-only import emits nothing and is not
 * followed. Every file reached in another package's directory must be under one of the script's `files` globs, or the
 * script must depend on a script of that package. Types builds (`MODE=types`) are left out: they emit declarations, not
 * inlined code.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { ROOT, packageDirs } from '../scripts/packages.mjs';
import { posix } from '../scripts/fs-path.mjs';

const packages = packageDirs().map((dir) => ({ dir, json: JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8')) }));
/** The package a file belongs to: the longest package directory that holds it. */
const ownerOf = (file) => {
  const rel = posix(relative(ROOT, file));
  let best = null;
  for (const p of packages) if (rel.startsWith(`${p.dir}/`) && (!best || p.dir.length > best.dir.length)) best = p;
  return best;
};

/** The specifiers a file imports at run time: declarations and re-exports that are not type-only, and `import()`. */
const runtimeImports = (file) => {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false);
  const out = [];
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const typeOnly =
        clause !== undefined &&
        (clause.isTypeOnly ||
          (!clause.name && clause.namedBindings !== undefined && ts.isNamedImports(clause.namedBindings) && clause.namedBindings.elements.length > 0 && clause.namedBindings.elements.every((e) => e.isTypeOnly)));
      if (!typeOnly) out.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.isTypeOnly) out.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      out.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
};

/** The package's compiler options, as its build reads them (its tsconfig, extending the root's `paths`). */
const optionsOf = (dir) => {
  const path = join(ROOT, dir, 'tsconfig.json');
  const config = ts.readConfigFile(path, ts.sys.readFile);
  return ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(path)).options;
};

/** Is `id` external for this rollup config? An array is matched exactly, as rollup matches it. */
const isExternal = (external, id) => (typeof external === 'function' ? external(id, undefined, false) === true : Array.isArray(external) ? external.includes(id) : false);

/** Every file one entry pulls into its bundle, following run-time imports that are not external. */
const reached = (entry, external, options) => {
  const seen = new Set();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const specifier of runtimeImports(file)) {
      if (!specifier.startsWith('.') && isExternal(external, specifier)) continue;
      const resolved = ts.resolveModuleName(specifier, file, options, ts.sys).resolvedModule;
      if (!resolved || resolved.isExternalLibraryImport || resolved.extension === ts.Extension.Dts) continue;
      queue.push(resolved.resolvedFileName);
    }
  }
  return seen;
};

/** Load a package's rollup configs as wireit's script runs them: in its directory, with its MODE. */
const configsOf = async (dir, mode) => {
  const before = process.cwd();
  const was = process.env.MODE;
  process.chdir(join(ROOT, dir));
  process.env.MODE = mode;
  try {
    const module = await import(`${pathToFileURL(join(ROOT, dir, 'rollup.config.js')).href}?mode=${mode}`);
    const value = typeof module.default === 'function' ? await module.default({}) : module.default;
    return [value].flat();
  } finally {
    process.chdir(before);
    if (was === undefined) delete process.env.MODE;
    else process.env.MODE = was;
  }
};

/** The exact count of (script, bundle, inlined package) edges on this tree: a new or lost edge is a reviewed change. */
const EDGES = 1467; // 1431 → 1467 (2026-12-31): the ./behavior bundles of table and of eight more marks inline the same two packages, in each mode; 1203 → 1431 (2026-12-31): each of the 57 ./behavior bundles inlines components-utils and shared-utils, as its element's does, in each mode; 1201 → 1203 (2026-12-29): stagger inlines the directives' own-reads.ts, in each mode; 1197 → 1201 (2026-12-27): markdown-editor's paste entry inlines components-utils, whose reader of a parsed page it asks, and shared-utils with it, in each mode; 1193 → 1197 (2026-12-27): markdown-editor's unseen and raw entries inline shared-utils, whose diagnostics they speak through, in each mode; 1013 → 1193 (2026-12-25): the 44 ./plain bundles inline components-utils and shared-utils, in each mode (176), and icon's two entries components-utils (4); 985 → 1013 (2026-12-24): the ./structure entries of seven more components inline components-utils and shared-utils, in each mode; 981 → 985 (2026-12-24): directives' ./each and ./compile, new, inline shared-utils, in each mode; 889 → 981 (2026-12-24): the ./structure entries of 23 more components inline components-utils and shared-utils, in each mode; 857 → 889 (2026-12-24): the ./structure entries of eight components inline components-utils and shared-utils, in each mode; 853 → 857 (2026-12-23): dialog's ask entry inlines components-utils and shared-utils, in each mode; 837 → 853 (2026-12-23): motion's ./keyframes and ./tween, new, and its presets, springs, stagger, tilt, paint and path entries inline shared-utils, whose diagnostics their development check for the kernel speaks through, in each mode; 833 → 837 (2026-12-23): the place entries of markdown-editor and code-editor inline field-editor, in each mode; 829 → 833 (2026-12-23): markdown-editor's typography inlines components-utils and shared-utils, in each mode; 805 → 829 (2026-12-23): six entries inline components-utils and shared-utils, in each mode: markdown-editor's link-card, outline, suggest, tables and uploads, and rich-text-editor's outline, whose list has moved to components-utils; 753 → 805 (2026-12-23): eleven entries of their own, in each mode, inline components-utils and shared-utils: the marks and suggestions of field-editor, code-editor and markdown-editor (the last two field-editor as well), color-picker's oklch, data-grid's filter, dialog's confirm, table's move and resize; 737 → 753 (2026-12-23): the search entries of field-editor, code-editor and markdown-editor inline components-utils and shared-utils, the last two field-editor as well, in each mode; 733 → 737 (2026-12-23): the renderer's and directives' allow-refresh entries inline shared-utils, in each mode; 729 → 733 (2026-12-21): ./starter-lite inlines directives core and shared-utils, in each mode; 727 → 729: the package root's bundle inlines shared-utils, in each mode

/** Each script that bundles, its mode, and every (bundle, inlined package) edge it builds, with whether it sees it. */
const edges = [];
let scripts = 0;
for (const { dir, json } of packages) {
  if (!existsSync(join(ROOT, dir, 'rollup.config.js'))) continue;
  for (const [name, script] of Object.entries(json.wireit ?? {})) {
    const mode = script?.env?.MODE;
    if (!script?.command?.includes('rollup') || mode === undefined || mode === 'types') continue;
    scripts++;
    const files = (script.files ?? []).map((f) => posix(join(dir, f)));
    const deps = (script.dependencies ?? []).map((d) => (typeof d === 'string' ? d : d.script)).filter((d) => d.includes(':')).map((d) => posix(join(dir, d.slice(0, d.lastIndexOf(':')))));
    const options = optionsOf(dir);
    for (const config of await configsOf(dir, mode)) {
      const input = join(ROOT, dir, config.input ?? 'src/index.ts');
      const bundle = posix(String([config.output].flat()[0]?.file ?? config.input)).split('/').pop();
      const inlined = new Map();
      for (const file of reached(input, config.external, options)) {
        const owner = ownerOf(file);
        if (!owner || owner.dir === dir) continue;
        const rel = posix(relative(ROOT, file));
        if (!inlined.has(owner.dir)) inlined.set(owner.dir, rel);
      }
      for (const [other, sample] of inlined) {
        const globbed = files.some((f) => f.startsWith(`${other}/`));
        const depends = deps.includes(other);
        edges.push({ dir, script: name, bundle, other, sample, seen: globbed || depends });
      }
    }
  }
}

test('every inlined package source is under a files glob of the script that bundles it, or that script depends on its build', () => {
  // The floor: the walk read the scripts and found edges. Exact, so a new or lost edge is a reviewed change here.
  assert.ok(scripts > 100, `bundling scripts read: ${scripts}`);
  assert.equal(edges.length, EDGES, `inlined edges: ${edges.length} (EDGES says ${EDGES}); a new one is reviewed here`);
  const blind = edges.filter((e) => !e.seen).map((e) => `${e.dir} :${e.script} ${e.bundle} inlines ${e.other} (${e.sample}), and the script neither lists its files nor depends on its build`);
  assert.deepEqual(blind, []);
});

test('CONTROL: combobox keeps @verajs/hooks/anchor external, like its other hooks, so no combobox bundle inlines a hook; shared-utils, which it does inline, is seen', () => {
  const combobox = edges.filter((e) => e.dir === 'packages/components/combobox');
  assert.ok(combobox.length > 0, 'combobox has inlined edges');
  assert.equal(combobox.some((e) => e.other === 'packages/hooks'), false, 'every hook is external in every combobox build');
  assert.ok(combobox.some((e) => e.other === 'packages/shared-utils' && e.seen), 'shared-utils is inlined and globbed');
});

test("CONTROL: select's window bundle inlines virtual-range, in both modes", () => {
  const window = edges.filter((e) => e.dir === 'packages/components/select' && e.bundle.startsWith('vera-select-window') && e.other === 'packages/hooks' && e.sample.includes('/virtual-range/'));
  assert.equal(window.length, 2, `select-window -> virtual-range: ${window.map((e) => e.script).join(', ')}`);
});

