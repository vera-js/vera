/**
 * **A component draws its signs, it does not write them.** A character the page's font lacks is looked for in every font of
 * the computer, once for each size and weight, before the first drawing. So each character past Latin-1 in a component's own
 * strings and sheets is listed here with its reason, and any other is a red row: `components-utils` has shapes (`signs.ts`).
 * Read through TypeScript, so a comment may show any sign.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';
import { posix } from '../scripts/fs-path.mjs';

const ROOT = join(import.meta.dirname, '..');
/** Text of ordinary fonts: spaces, dashes, quotes, the bullet, the dots and the small angle marks. */
const PLAIN = /[ -\u00ff\s\p{Cc}\u200b\u2010-\u2026\u202f\u2039\u203a\ufffd]/u;
/** What is written all the same, and why. */
const LISTED = {
  'packages/components/kbd/src/kbd/spell.ts': "the keys' own signs, which are text a reader copies; Apple's fonts have them",
  'packages/components/markdown-editor/src/unseen/copied.ts': "a task's box in a copy, text for another program: nothing of it is drawn here",
  'packages/components/rich-text-editor/src/shortcuts/shortcuts.ts': "the keys' own signs, as kbd's",
  'packages/field-editor/src/suggestions.ts': 'a line break in a suggestion, drawn only where there is one',
};
const sources = (at) =>
  readdirSync(join(ROOT, at), { recursive: true, withFileTypes: true })
    .filter((one) => one.isFile() && /(?<!\.d|demo|surface|surface\.plain|diagnostics)\.ts$/.test(one.name))
    .map((one) => posix(relative(ROOT, join(one.parentPath, one.name))));
const FILES = [...readdirSync(join(ROOT, 'packages/components')).map((name) => `packages/components/${name}/src`), 'packages/components-utils/src', 'packages/field-editor/src'].flatMap(sources);

/** Each sign in the code's strings and templates, a CSS escape (`\2713`) included. */
const signs = (code) => {
  const found = new Set();
  const visit = (node) => {
    const text = ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node) ? node.text : '';
    const read = text.replace(/\\u?([0-9a-f]{4,6})(?![0-9a-f])/gi, (whole, hex) => (parseInt(hex, 16) > 0x10ffff ? whole : String.fromCodePoint(parseInt(hex, 16))));
    for (const character of read) if (!PLAIN.test(character)) found.add(character);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('a.ts', code, ts.ScriptTarget.Latest, true));
  return [...found];
};

test('CONTROL: a sign is found however it is written, and one in a comment is not', () => {
  assert.deepEqual(signs("const a = '✕';"), ['✕']);
  assert.deepEqual(signs('const a = `${b}::before{content:"\\\\2713"}`;'), ['✓']);
  assert.deepEqual(signs("const a = `${b}📁${c}`;"), ['📁']);
  assert.deepEqual(signs("/** ✕ */ const a = '× • …'; // ✓"), []);
});

test("no component writes a sign that a page's font may lack", () => {
  assert.ok(FILES.length > 300, `the corpus: ${FILES.length} files`);
  const found = Object.fromEntries(FILES.map((file) => [file, signs(readFileSync(join(ROOT, file), 'utf8'))]).filter(([, some]) => some.length));
  const more = Object.entries(found).filter(([file]) => !LISTED[file]);
  assert.deepEqual(more, [], "draw it with a shape of components-utils' signs.ts, or list it here with its reason");
  assert.deepEqual(Object.keys(LISTED).filter((file) => !found[file]), [], 'listed, and has none any more: take it off the list');
});
