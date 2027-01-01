/**
 * **A named import of every kit file has a type**, read as an app reads it: under `strict`, through each package's `exports`, against the built `.d.ts` files, in both ways that an app
 * resolves a package. `exports['./kit']` names a JavaScript file, so TypeScript looks for the `.d.ts` beside it (`scripts/component-kit-types.mjs`); without one each named import is an
 * error for the app and for nobody here, for the repository's own configs never import a kit file by name.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import ts from 'typescript';
import { posix } from '../scripts/fs-path.mjs';
import { ROOT } from '../scripts/packages.mjs';

/** Exact, so a kit file that the test stopped seeing is seen. */
const KITS = 85;
const kits = globSync('packages/components/*/kit/vera-*.js', { cwd: ROOT }).map(posix).sort().map((file) => {
  const pack = JSON.parse(readFileSync(new URL(`../${file.replace(/kit\/[^/]+$/, 'package.json')}`, import.meta.url), 'utf8')).name;
  return { pack, tag: basename(file, '.js'), Class: /^export class (\w+) /m.exec(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'))[1] };
});

const WAYS = {
  bundler: { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler },
  nodenext: { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext },
};
/** What the compiler says of `text`, a module of an app, as `TS1234: words`. `hides`: files it is told are not there. */
const errorsOf = (text, way, hides) => {
  const options = { ...WAYS[way], strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [] };
  const host = ts.createCompilerHost(options);
  const app = posix(`${ROOT}/tests/consumer/kit-app.ts`).replace(/\/\/+/g, '/');
  const { fileExists, getSourceFile, readFile } = host;
  const isApp = (file) => posix(file) === app;
  host.fileExists = (file) => isApp(file) || (!hides?.test(posix(file)) && fileExists(file));
  host.readFile = (file) => (isApp(file) ? text : readFile(file));
  host.getSourceFile = (file, ...rest) => (isApp(file) ? ts.createSourceFile(file, text, options.target, true) : getSourceFile(file, ...rest));
  return ts.getPreEmitDiagnostics(ts.createProgram([app], options, host)).map(({ code, messageText, file }) => `TS${code}${file && !isApp(file.fileName) ? ` in ${basename(file.fileName)}` : ''}: ${ts.flattenDiagnosticMessageText(messageText, ' ')}`);
};

const NAMED = kits.map(({ pack, Class }) => `import { ${Class} } from '${pack}/kit';\n`).join('');
/** Each is a class that makes the element its tag names, and says its list; one may be extended. */
const USED = kits.map(({ tag, Class }) => `{ const made: HTMLElementTagNameMap['${tag}'] = new ${Class}(); const list: readonly string[] = ${Class}.dependencies; void [made, list]; class Mine extends ${Class} { static styles = 'mine'; } void Mine; }\n`).join('');

test('every kit file is read', () => assert.equal(kits.length, KITS));

for (const way of Object.keys(WAYS))
  test(`a named import of each compiles under strict, by ${way}`, () => assert.deepEqual(errorsOf(NAMED + USED, way), []));

test('a name that is not there is refused, and so is a value that a property does not take', () => {
  const said = errorsOf("import { VeraNothing } from '@vera-components/dialog/kit';\nimport { VeraTabs } from '@vera-components/tabs/kit';\nimport { VeraCopyButton } from '@vera-components/copy-button/kit';\nvoid VeraNothing;\nnew VeraTabs().value = 1;\nnew VeraCopyButton().copiedLabel = 1;\nnew VeraTabs().addEventListener('tabchange', ({ detail }) => detail.nothing);", 'bundler');
  assert.deepEqual(said.map((each) => each.slice(0, 6)), ['TS2305', 'TS2322', 'TS2322', 'TS2339'], said.join('\n'));
});

test('hydrationOptional is typed on a file that says it, and is no property of one that does not', () => {
  const said = errorsOf("import { VeraSpinner } from '@vera-components/spinner/kit';\nimport { VeraButton } from '@vera-components/button/kit';\nconst yes: true = VeraSpinner.hydrationOptional;\nvoid [yes, VeraButton.hydrationOptional];", 'bundler');
  assert.deepEqual(said.map((each) => each.slice(0, 6)), ['TS2339'], said.join('\n'));
  assert.match(said[0], /hydrationOptional/);
});

test('CONTROL: with the declarations hidden, each named import is an error', () => {
  const said = errorsOf(NAMED, 'bundler', /\/kit\/vera-[^/]+\.d\.ts$/);
  assert.deepEqual([said.length, said.every((each) => each.startsWith('TS7016'))], [KITS, true], said.slice(0, 3).join('\n'));
});
