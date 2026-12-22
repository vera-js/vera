/**
 * **A binding whose name starts with `=` is refused, with one code, by the client in both builds and by the server.**
 *
 * `<p =x=${v}>`: the HTML tokenizer opens a name with `=` (the one place it takes one), and no engine's `setAttribute`
 * takes that name. Before, the renderer's scanner did not read it as a binding, so the value was dropped with no word in
 * either build, while the server bound it. Its controls (an `=` anywhere but the name's first character) are refused by
 * neither. A hole inside a quote name (`="${v}"`, `a"${v}"`) is a name expression, refused by the server and by
 * development, dropped by production as every name hole is. The quote names (`a"b=${v}`), which the client now binds as
 * lite does, are rendered in the browser rows:
 * jsdom refuses names the engines accept.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { hydrating } from './hydration.mjs';
import { load, isProduction } from './dist.mjs';
import { ROWS, T } from './fixtures/attribute-name-equals.mjs';

/** The code both builds print (production keeps the code, development the words too). */
const CODE = /attribute-name-refused/;
/** A name expression, as each side says it (the development words, or production's code). */
const NAME_HOLE = /name-expression|cannot be an expression/;

/* ── server, in its own process ─────────────────────────────────────────────────────────────── */
const serverScript = `
import { serializeTemplate } from '@verajs/ssr';
import { ROWS, T } from './tests/fixtures/attribute-name-equals.mjs';
process.stdout.write(JSON.stringify(ROWS.map((row) => {
  try { return 'served ' + serializeTemplate(T(row)); } catch (error) { return error.message; }
})));
`;
const server = JSON.parse(
  execFileSync(process.execPath, ['--input-type=module', '-e', serverScript], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
);

/* ── client ─────────────────────────────────────────────────────────────────────────────────── */
const dom = new JSDOM('<!doctype html><body></body>');
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment'])
  globalThis[key] = dom.window[key];
const { renderInto } = await load('renderer');
const hydrateInto = await hydrating();
const clientSays = (row) => {
  const host = document.createElement('div');
  try {
    renderInto(T(row), host);
    return `rendered ${host.innerHTML}`;
  } catch (error) {
    return error.message;
  }
};

test('the table is exercised on both sides, refusals AND controls', () => {
  assert.equal(server.length, ROWS.length);
  assert.equal(ROWS.filter((r) => r.refused).length, 4);
  assert.equal(ROWS.filter((r) => r.nameHole).length, 3);
  assert.equal(ROWS.filter((r) => !r.refused && !r.nameHole).length, 3);
});

test('the client (this build) and the server refuse exactly the rows that open a name with "="', () => {
  const wrong = [];
  for (let i = 0; i < ROWS.length; i++) {
    const row = ROWS[i];
    if (row.nameHole) continue;
    const client = CODE.test(clientSays(row));
    const served = CODE.test(server[i]);
    if (client !== row.refused || served !== row.refused) wrong.push(`${row.label}: client ${client ? 'refused' : 'allowed'}, server ${served ? 'refused' : 'allowed'} (${server[i].slice(0, 80)})`);
  }
  assert.deepEqual(wrong, [], `\n  ${wrong.join('\n  ')}`);
});

/**
 * Before, `<p title="t" =x=${v}>` rendered `=x="0\uFFFF"` in the client: the renderer's internal marker reached the
 * page as an attribute value. No row may leave it in the markup, refused or bound, nor in the server's output.
 */
test("no row leaves the renderer's marker (U+FFFF) in the page or in the server's markup", () => {
  const leaked = ROWS.filter((row, i) => clientSays(row).includes('\uFFFF') || server[i].includes('\uFFFF')).map((r) => r.label);
  assert.deepEqual(leaked, []);
});

/** A quote is a name character, so `="${v}"` and `a"${v}"` hold the hole inside a name, as `<p a${v}>` does. */
test('a hole inside a quote name: the server and development refuse it as a name expression, production drops it', () => {
  const wrong = [];
  for (let i = 0; i < ROWS.length; i++) {
    const row = ROWS[i];
    if (!row.nameHole) continue;
    const client = clientSays(row);
    const clientOk = isProduction ? client.startsWith('rendered ') && !client.includes('"v"') : NAME_HOLE.test(client);
    if (!clientOk || !NAME_HOLE.test(server[i])) wrong.push(`${row.label}: client ${client.slice(0, 80)} | server ${server[i].slice(0, 80)}`);
  }
  assert.deepEqual(wrong, [], `\n  ${wrong.join('\n  ')}`);
});

test('a control row binds its value on both sides (the value is not dropped)', () => {
  const control = ROWS.find((r) => r.label === 'control: data-x=${v}');
  assert.match(clientSays(control), /data-x="v"/);
  assert.match(server[ROWS.indexOf(control)], /data-x="v"/);
});

test('the development message names the written name and carries no value', { skip: isProduction && 'production prints the code only' }, () => {
  const secret = { label: 'secret', strings: ['<p =x=', '>t</p>'], values: () => ['s3cr3t-value'], refused: true };
  const said = clientSays(secret);
  assert.match(said, /starts with "="/);
  assert.match(said, /=x/);
  assert.doesNotMatch(said, /s3cr3t/);
});

test('refused on the second render too: nothing half-built is cached', () => {
  const row = ROWS[0];
  assert.match(clientSays(row), CODE);
  assert.match(clientSays(row), CODE);
});

test('hydration refuses it cleanly: the error escapes, and the server markup is untouched', () => {
  const host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = '<p>t</p>';
  assert.throws(() => hydrateInto(T(ROWS[0]), host), CODE);
  assert.equal(host.innerHTML, '<p>t</p>');
});
