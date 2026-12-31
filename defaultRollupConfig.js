import typescript from '@rollup/plugin-typescript';
import terser from '@rollup/plugin-terser';
import { dts } from 'rollup-plugin-dts';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The call by which an element adopts its own sheet (`adoptOwnSheet`): a kit file has that sheet itself. */
const HOST_SHEET = /adoptOwnSheet\(host, (?:SHEET), \w+(?:, IMPORTANT)?\)/g;

/** Every workspace package lives at some depth under here (`packages/core`, `packages/components/select`). */
const PACKAGES = join(dirname(fileURLToPath(import.meta.url)), 'packages');

/**
 * **A build refuses a TypeScript plugin below 12.3.1**, the release that cancels the program update TypeScript 6.0's
 * watch `close()` leaves pending (rollup/plugins#2025). Below it a build never ends (the Windows clean-build hang) or,
 * in a tree last installed before `package.json` moved, fails with Rollup's bare "Unexpected early exit" (measured on
 * Windows, 2026-11-21): neither says the cause, which is an install older than `package.json`. Read once per config
 * load, from the copy this file imports: resolved from this file (through any workspace link; `createRequire`, since
 * a synchronous `import.meta.resolve` needs Node 20.6 and `engines` says 20), its package's `package.json` is the
 * nearest one above the entry named for it (the package does not export
 * `./package.json`). Compared as numbers, so 12.10.0 passes. `tests/build-exits.test.mjs` holds the floor equal to the
 * range in `package.json`.
 */
export const PLUGIN_FLOOR = '12.3.1';
/** Semver order: the release numbers first; a prerelease of the floor itself (12.3.1-beta) sorts below it. */
export const pluginFloorError = (version, at) => {
  const [release, prerelease] = String(version).split(/-(.*)/s);
  const have = release.split('.').map(Number);
  const need = PLUGIN_FLOOR.split('.').map(Number);
  const refused = `[vera] @rollup/plugin-typescript ${version} at ${at} is below the ${PLUGIN_FLOOR} package.json asks for: a build would not end (or would end early). Run npm install.`;
  for (let i = 0; i < 3; i++) {
    if (have[i] > need[i]) return null;
    if (!(have[i] === need[i])) return refused;
  }
  return prerelease === undefined ? null : refused;
};
{
  let dir = dirname(createRequire(import.meta.url).resolve('@rollup/plugin-typescript'));
  while (!existsSync(join(dir, 'package.json')) || JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).name !== '@rollup/plugin-typescript') {
    if (dirname(dir) === dir) throw new Error('[vera] the installed @rollup/plugin-typescript has no package.json above its entry');
    dir = dirname(dir);
  }
  const error = pluginFloorError(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version, dir);
  if (error) throw new Error(error);
}

/**
 * @param manglePropsRegex Opt-in property mangling for the production build. Terser mangles locals
 * and top-level names by default, but NOT property names — so internal class fields survive into
 * the bundle unless a package opts in. A package that does prefixes its internals with `_` and
 * passes /^_[a-z]/; names that must survive (interop wire formats like `_$litType$`, DOM contracts
 * like `handleEvent`, cross-package contracts like core's `_$r$`) simply do not match the pattern.
 * Deliberately opt-in per package: the fields core keeps on an element (`_$h$` hooks, `_$g$` generation, `_$r$` root,
 * `_$c$` cleanups) are cross-boundary contracts, sigiled so no mangler ever renames them.
 */
/**
 * @param options.input Entry file (default `src/index.ts`) — secondary entries like the
 * renderer's `hydrate` build pass their own.
 * @param options.alwaysExternal Specifiers kept external in **every** mode, production included.
 * @param options.structure Builds the component with no look, for its `./structure` entry: an import of `./x.js` is answered by
 * `x.structure.ts` where that file stands beside `x.ts`. It exports the same names, and `x.ts` is made from it, so there is one source.
 * @param options.kit Builds a component's options and setup for its `./behavior` entry: the call that adopts the host's own sheet is taken out,
 * because the `./kit` file made beside it (`scripts/component-kit.mjs`) carries that sheet as `static styles`. `'no sheet'` where there is none.
 * @param options.mangle `false` for an oracle build only: names left as written (never in a shipped build)
 * @param options.preamble A line terser writes FIRST in the production bundle — through terser, so the source map is
 * offset with it (a string prepended afterwards would put every mapped position one line off).
 *
 * Production normally inlines everything so each `.min.js` stands alone, which is right for a
 * module that shares no runtime state with core — `@verajs/styles` and `@verajs/renderer/spread` import
 * nothing and are wired by the app. It is wrong for a module built *on* core's API: inlining would
 * give a CDN page a second copy of core, and with it a second insert registry and a second store
 * identity. `@verajs/store` calls `createStore` and core's hooks, so core stays external and resolves through the
 * import map to the one everything else is using.
 */
export const defaultRollupConfig = (fileName, dependencies, manglePropsRegex, options = {}) => {
  const mode = process.env.MODE;
  const isProduction = mode === 'prod';
  const isTypes = mode === 'types';
  /**
   * **`node`: production's pipeline with development's words** — minified and standalone, `__DEV__` left `true`. For a
   * build TOOL whose messages are its only output and which no page downloads: `@verajs/jsx`'s compiler, mapped by its
   * `node` export condition (2026-10-09). Not the development file, because that one is unminified, and measured cold
   * that cost the compiler 1–1.5% over its first 20 passes of a real corpus (both A/A pairs inside 0.6%); minified, the
   * same code tied the production compiler cold and steady.
   */
  const isNode = mode === 'node';
  const minified = isProduction || isNode;

  const file = fileName + (isProduction ? '.min.js' : isTypes ? '.d.ts' : '.js');

  /**
   * `__DEV__` is folded to a literal before terser runs, so development-only code — the profiler
   * instrumentation among it — costs production zero bytes. Terser's `dead_code` then deletes
   * `if (false) { … }` outright. A tiny plugin rather than @rollup/plugin-replace: the repo ships
   * no runtime dependencies and there is no reason for the build to grow one for six lines.
   *
   * Guard development-only work as `if (__DEV__) { … }` at statement level. That is the shape
   * terser eliminates cleanly; a `__DEV__ &&` expression inside a hot path survives as a
   * conditional in the AST until terser folds it, which it does, but the statement form is the one
   * to reach for so the intent reads.
   */
  /**
   * `__VERSION__` → the building package's own version, as a string literal — read from the
   * `package.json` in the directory the build runs in, which is always the package's. Padded like
   * the flags above; a version longer than the placeholder shifts its line, which is rare and only
   * costs a source-map column. Uses: `@verajs/jsx`'s loader keys its compiled cache by it, and
   * `@verajs/renderer`'s development build compares it with the slots module's.
   */
  const version = JSON.stringify(
    JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')).version
  ).padEnd('__VERSION__'.length);
  const defineDev = () => {
    return {
      name: 'define-dev',
      /**
       * **Padded to the same width, and that is what makes `map: null` true.**
       *
       * `map: null` tells Rollup this transform moved nothing, so the map it already has still
       * applies. A bare `true`/`false` is shorter than `__DEV__`, which shifts every column after it
       * on that line — small, but the same lie the two comment strippers below were telling in
       * whole lines. Terser removes the padding from the production bundle, and a development bundle
       * carries two spaces per occurrence in exchange for a map that lands on the right character.
       */
      renderChunk(code) {
        const replacement = (isProduction ? 'false' : 'true').padEnd('__DEV__'.length);
        return {
          code: code
            .replace(/\b__DEV__\b/g, replacement)
            .replace(/\b__VERSION__\b/g, version),
          map: null,
        };
      },
    };
  };

  /** An import of `./x.js` is answered by its twin of that kind (`x.structure.ts`, `x.kit.ts`) where one stands beside it. */
  const twin = (kind) => ({
    name: `twin-${kind}`,
    resolveId(source, importer) {
      if (importer === undefined || !/^\..*\.js$/.test(source) || source.endsWith(`.${kind}.js`)) return null;
      const file = resolve(dirname(importer), source.replace(/\.js$/, `.${kind}.ts`));
      return existsSync(file) ? this.resolve(source.replace(/\.js$/, `.${kind}.js`), importer) : null;
    },
  });

  /**
   * After TypeScript, which reads its sources from the disk: exactly one call, so a component that adopts its sheet another way stops the build. It stands
   * in the setup, `element.ts`, also where the entry is a `behavior.ts` over it; that file has to have been read, or nothing was taken out.
   */
  const withoutSheet = () => {
    const input = resolve(options.input);
    const setup = options.kit === 'no sheet' ? input : input.replace(/behavior\.ts$/, 'element.ts');
    let read = false;
    return {
      name: 'without-sheet',
      transform(code, id) {
        if (resolve(id) !== setup) return null;
        read = true;
        const calls = code.match(HOST_SHEET) ?? [];
        const wanted = options.kit === 'no sheet' ? 0 : 1;
        if (calls.length !== wanted) this.error(`${options.input}: ${calls.length} calls adopt the host's sheet, where ./behavior takes out ${wanted}`);
        /** One that asks a root whether its sheet is there (input) is told that it is: the kit file's own stands in each root it is in. */
        return { code: code.replace(HOST_SHEET, 'void 0').replace(/\bSHEET in \w+\.getRootNode\(\)/g, 'true'), map: null };
      },
      buildEnd(error) {
        if (!error && !read) this.error(`${options.input}: ${setup} is not in it, so no sheet was taken out`);
      },
    };
  };

  const removeEslintComments = () => {
    return {
      name: 'remove-eslint-comments',
      /**
       * **Emptied, not deleted** — see `remove-todo-comments` below for why.
       */
      renderChunk(code) {
        return { code: code.replace(/\/\/\s*eslint-disable-next-line.*\n/g, '\n'), map: null };
      },
    };
  };

  const removeTodoComments = () => {
    return {
      name: 'remove-todo-comments',
      /**
       * **Emptied, not deleted, so the line count does not change.**
       *
       * `map: null` is a claim that this transform moved nothing and Rollup's existing map still
       * applies. Removing a whole line breaks that claim for **every line after it**, and the map
       * was wrong by exactly that much: five `eslint-disable-next-line` comments in the sources put
       * `@verajs/core` and `@verajs/renderer`'s dev maps one line out — verified by asking the map
       * where `const untrack` came from and getting the `*​/` above it.
       *
       * Leaving a blank line makes the claim true. Terser deletes it from the production bundle, and
       * the point of stripping these was never the byte, it was not shipping the comment.
       */
      renderChunk(code) {
        return { code: code.replace(/.*\/\/\s*TODO.*\n/g, '\n'), map: null };
      },
    };
  };

  return {
    input: options.input ?? 'src/index.ts',
    output: {
      file: isProduction ? `dist/${file}` : isNode ? `dist/node/${file}` : `dist/development/${file}`,
      format: 'es',
      sourcemap: true,
      /**
       * **Rollup's own relative paths land outside the repository.** Measured: every `sources` entry
       * in every map resolved to somewhere above the checkout — `../../../../src/store/store.ts`
       * from `packages/core/dist/` is `/Users/…/dev/src/…`, and the development maps were a level
       * further out again. Nothing *broke*, because `sourcesContent` is embedded and a browser
       * prefers it, but anything that resolves `sources` on disk — an error reporter, a bundler
       * consuming the map, an editor — got nothing, and a published path naming a directory tree
       * that only exists on one machine is wrong on its own terms.
       *
       * The tail after the leading `../`s is right; only the climb is wrong. So it is rebuilt from
       * the package this build is running in: `src/…` for the package's own files and `<pkg>/src/…`
       * for a workspace dependency that was inlined, looked up under `packages/` itself as well, so a
       * nested package (`packages/components/select`) finds `shared-utils` (CI, 2026-11-21). A path
       * that resolves to nothing is left exactly as Rollup produced it rather than replaced with a
       * different guess. Rollup's paths use the platform's separator (backslashes on Windows, where
       * this matched nothing until 2026-11-21), and a map's `sources` are URLs, so they get `/`.
       */
      sourcemapPathTransform: (relativePath, sourcemapPath) => {
        const tail = relativePath.replace(/^(\.\.[\\/])+/, '');
        for (const base of [process.cwd(), dirname(process.cwd()), PACKAGES]) {
          const absolute = resolve(base, tail);
          if (existsSync(absolute)) return relative(dirname(sourcemapPath), absolute).split(sep).join('/');
        }
        return relativePath.split(sep).join('/');
      },
    },
    external: !minified ? (dependencies ?? []) : (options.alwaysExternal ?? []),
    plugins: [
      defineDev(),
      options.structure && twin('structure'),
      options.kit && twin('kit'),
      typescript({
        outDir: isProduction ? 'dist/' : isNode ? 'dist/node/' : 'dist/development/',
        compilerOptions: {
          composite: false,
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          /**
           * The root tsconfig allows `.ts` imports for examples/npm-ts (with `noEmit`, which only a type check can use),
           * and the plugin emits, so every build carried TS5096. An options diagnostic makes TypeScript skip every
           * semantic one, so no build reported a type error. No package source imports a `.ts` path.
           */
          allowImportingTsExtensions: false,
        },
      }),
      options.kit && !isTypes && withoutSheet(),
      minified &&
        terser({
          output: {
            comments: false,
            /**
             * `@__PURE__` marks survive into the min bundle so a consumer's bundler (and
             * `bench/size.mjs`, which measures the way a consumer bundles) can tree-shake a
             * module-scope call the mark declares side-effect-free — core's `svg`/`mathml` tags
             * are built by calls, and without the mark every app carried both whether it used
             * them or not. Terser itself already honors the marks; this keeps them for the next
             * tool in the chain.
             */
            preserve_annotations: true,
            /**
             * Terser 5.43 turned this off by default. On, a function passed as an argument is wrapped in parentheses,
             * the hint V8 reads as "compile this eagerly"; every bundle raced so far was built with it on, so it is
             * pinned rather than left to a dependency's default: a terser upgrade then leaves the shipped bytes alone.
             */
            wrap_func_args: true,
            ...(options.preamble ? { preamble: options.preamble } : {}),
          },
          /**
           * `keep_quoted` because a quoted access and a dynamic write can name the same
           * property: motion's `settings['when']` is read with a literal string while
           * parse *writes* the key from a table (`settings[key] = …`), which no minifier
           * can rename. Leaving quoted names alone keeps the two spellings agreeing;
           * an underscore-prefixed contract name is never quoted, so core loses nothing.
           */
          /**
           * `options.mangle: false` is for an ORACLE build only (D29, 2026-11-12): the real production pipeline with names
           * left as written, so a tool can ask whether a module-level binding survives production by its name. A
           * parameter, never the environment, and its caller writes outside dist; every shipped build leaves it unset.
           */
          mangle: options.mangle === false ? false : manglePropsRegex ? { properties: { regex: manglePropsRegex, keep_quoted: true } } : {},
          compress: {
            /**
             * Only `log`. `console.error`/`warn` are how the library reports real failures to a
             * consumer — the autoloader's "Failed to load custom element" among them — and
             * `drop_console: true` would silence those too.
             */
            drop_console: ['log'],
            drop_debugger: true,
            passes: 3,
            /**
             * The output is an ES module targeting modern engines, and saying so is worth bytes:
             * `module` enables toplevel tightening, `ecma: 2020` lets compress use modern forms it
             * otherwise avoids, and `pure_getters` lets it drop unused property reads — safe here
             * because no framework code relies on a bare unused read for a proxy-trap side effect
             * (subscription reads are always arguments or assignments). Measured together with the
             * annotation line above and core's property mangling: −42 B gzipped on the counter app.
             */
            ecma: 2020,
            module: true,
            pure_getters: true,
          },
        }),
      removeEslintComments(),
      removeTodoComments(),
      isTypes &&
        dts({
          compilerOptions: { composite: false },
        }),
    ],
  };
};
