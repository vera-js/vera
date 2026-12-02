/**
 * **What every attribute package promises, for the suite `scripts/new-package.mjs` writes**: importing it registers nothing
 * and says nothing, its one export is `adopt`, a server with no document imports it too, and its sheet file is the text
 * the built bundle adopts. The adoption itself is read in a browser.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load } from './dist.mjs';

const GLOBALS = ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'];

/** What the suite's own child process reads, printed as JSON: each import is in a process of its own. */
const scenarios = {
  server: async (entry, said) => ({ exports: Object.keys(await load(entry)).sort(), said }),
  page: async (entry, said) => {
    const { JSDOM } = await import('jsdom');
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    for (const key of GLOBALS) globalThis[key] = dom.window[key];
    const define = customElements.define;
    let defined = 0;
    customElements.define = (...args) => (defined++, define.apply(customElements, args));
    const { adopt } = await load(entry);
    adopt(document.body.attachShadow({ mode: 'open' }));
    return { defined, said, adopt: typeof adopt };
  },
};

/**
 * @param {string} name The package's name with no scope
 * @param {string} url The suite's own `import.meta.url`: the child processes run that file
 * @param {RegExp} [look] What the look holds, so the capture is known to have read it
 */
export const attributePackage = async (name, url, look = new RegExp(`data-vera-${name}`)) => {
  const entry = `vera-components/${name}`;
  const scenario = process.env.VERA_PACKAGE_SCENARIO;
  if (scenario !== undefined) {
    const said = [];
    console.warn = console.error = (...args) => said.push(String(args[0]));
    process.stdout.write(JSON.stringify(await scenarios[scenario](entry, said)));
    return;
  }
  const run = (which) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(url)], {
      encoding: 'utf8',
      env: { ...process.env, VERA_PACKAGE_SCENARIO: which },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };

  test(`on a page, importing @${entry} registers nothing and says nothing, and adopt takes a shadow root with no throw`, () => {
    const { defined, said, adopt } = run('page');
    assert.equal(adopt, 'function');
    assert.equal(defined, 0, 'no element is registered');
    assert.deepEqual(said, []);
  });

  test(`a server imports @${entry} with no document, and its one export is adopt`, () => {
    const { exports, said } = run('server');
    assert.deepEqual(exports, ['adopt']);
    assert.deepEqual(said, []);
  });

  /** The `<link>` file is the text the shipped bundle adopts, byte for byte, so the two can never say different things. */
  test('the sheet file is exactly the text the built bundle adopts', async () => {
    const { capture } = await import('../scripts/attribute-css.mjs');
    const dir = new URL(`../packages/components/${name}/`, import.meta.url);
    const { filename } = JSON.parse(readFileSync(new URL('package.json', dir), 'utf8'));
    const adopted = await capture(fileURLToPath(new URL(`dist/${filename}.min.js`, dir)));
    assert.match(adopted, look, 'CONTROL: the capture read the look');
    assert.equal(readFileSync(new URL(`dist/${filename}.css`, dir), 'utf8'), `${adopted}\n`);
  });
};
