/**
 * **Select's shared sheet is built only where the engine can construct one.** Safari before 16.4 has a `CSSStyleSheet`
 * whose constructor throws ("Illegal constructor"), and `replaceSync` arrived with constructable sheets on every
 * engine, so the bundle asks for `replaceSync` on the prototype, as `adoptOwnSheet` does. Each case imports the real
 * bundle in its own process (the sheet is built at import): an engine like old Safari must import it without a throw and
 * hand over the text alone; one that constructs sheets (the control) must hand over a sheet holding that text. Runs
 * against both builds.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const CASE = process.env.VERA_SELECT_SHEET_CASE;

if (CASE !== undefined) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent'])
    globalThis[key] = dom.window[key];
  if (CASE === 'old-safari')
    /** Old Safari: the interface is there, its constructor throws, and it has no replaceSync. */
    globalThis.CSSStyleSheet = class {
      constructor() {
        throw new TypeError('Illegal constructor');
      }
    };
  else
    /** An engine with constructable sheets: one records the text it was given. */
    globalThis.CSSStyleSheet = class {
      text = '';
      replaceSync(text) {
        this.text = text;
      }
    };
  const out = {};
  try {
    const { VeraSelect } = await load('vera-components/select');
    out.imported = true;
    out.text = typeof VeraSelect.styles.cssText === 'string' && VeraSelect.styles.cssText.length;
    out.comments = VeraSelect.styles.cssText.match(/\/\*[^*]{0,60}/g) ?? [];
    out.sheet = VeraSelect.styles.styleSheet === undefined ? null : VeraSelect.styles.styleSheet.text === VeraSelect.styles.cssText;
  } catch (error) {
    out.imported = false;
    out.error = String(error);
  }
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const run = (name) => {
  const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
    encoding: 'utf8',
    env: { ...process.env, VERA_SELECT_SHEET_CASE: name },
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

test('CONTROL: where sheets are constructable, the bundle hands over one sheet holding its text', () => {
  const out = run('constructable');
  assert.equal(out.imported, true, out.error);
  assert.ok(out.text > 1000, `the text is there: ${out.text}`);
  assert.equal(out.sheet, true, 'a constructed sheet, with the same text');
});

/** Text in a template literal is data to the minifier: a comment there ships in every bundle (10 of them were 1.1 KB gzipped of select's). */
test('the sheet a page gets holds no comment: its notes stand above it in the source (CONTROL: its rules are there)', () => {
  const out = run('constructable');
  assert.ok(out.text > 1000, `CONTROL: ${out.text}`);
  assert.deepEqual(out.comments, []);
});

test('old Safari (a CSSStyleSheet whose constructor throws, no replaceSync): the bundle imports, and hands over the text alone', () => {
  const out = run('old-safari');
  assert.equal(out.imported, true, `the import threw: ${out.error}`);
  assert.ok(out.text > 1000, `the text is there: ${out.text}`);
  assert.equal(out.sheet, null, 'no sheet');
});
