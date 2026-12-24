/**
 * **A spread's key wins over an attribute written in the same tag, wherever the spread stands.** The client reads the
 * tag's written attributes when it parses the template, and a spread commits after that. A server writes the tag from left
 * to right, and of two attributes of one name a parser keeps the first: so a key that took an attribute away
 * (`{ title: null }`, `{ '?hidden': false }`) took only one written before the spread, and one written after it was served.
 *
 * Every tag here is served by `@verajs/ssr` in a child, which installs globals of its own, parsed, and compared with a
 * client render of the same template, name by name; then it is adopted.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { distUrl, load } from './dist.mjs';
import { hydrating } from './hydration.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'])
  globalThis[key] = dom.window[key];

const { html } = await load('core');
const { spread } = await load('renderer/spread');
const renderInto = await hydrating();

/** `s` and `t` are spreads, `x` a value, `r` a ref; each tag's element is the first in it. */
const TAGS = {
  'written after': '<p ${s} id="b"></p>',
  'written after, in capitals': '<p ${s} ID="b"></p>',
  'written after, no value': '<p ${s} hidden></p>',
  'written on both sides': '<p id="a" ${s} id="b"></p>',
  'three after': '<p ${s} id="b" title="u" hidden></p>',
  'on lines of their own': '<p\n  ${s}\n  id="b"\n  hidden\n></p>',
  'after a further hole': '<p ${s} lang=${x} id="b"></p>',
  'after a further hole, no space between': '<p ${s} lang="${x}"id="b" hidden></p>',
  'after a value of two holes': '<p ${s} lang="a ${x} b ${x} c" id="b"></p>',
  'after an event and a boolean': '<p ${s} @click=${() => {}} ?inert=${x} id="b"></p>',
  'bound, then written': '<p ${s} id=${x} id="b"></p>',
  'written, then bound': '<p ${s} id="b" id=${x}></p>',
  'bound, the spread, then written': '<p id=${x} ${s} id="b"></p>',
  'written, the spread, then bound': '<p id="b" ${s} id=${x}></p>',
  'a bound boolean, the spread, then written': '<p ?hidden=${x} ${s} hidden></p>',
  'two spreads, written between': '<p ${s} id="b" ${t}></p>',
  'two spreads, written after': '<p ${s} ${t} id="b" hidden></p>',
  'two spreads and a bound one, written after each': '<p ${s} id="b" lang=${x} title="u" ${t} hidden></p>',
  'a value with > and quotes': '<p ${s} title=\'x > "y"\' id="b > c" lang="it\'s"></p>',
  'a value with <': '<p ${s} title="a <i id=q" id="b"></p>',
  'unquoted, at the end of the tag': '<p ${s} title=u id=b></p>',
  'unquoted, a slash in it': '<br ${s} title=u id=b/>',
  'quoted, before a slash': '<br ${s} id="b"/>',
  'unquoted, a < in it': '<p ${s} title=a<c id="b"></p>',
  'a name with a <': '<p ${s} a<b="<i id=q" id="b" ${t}></p>',
  'a name with a <, written last': '<p id="b" ${s} a<b></p>',
  'a < in a value, then bound': '<p ${s} title="a <i id=q" id="b" lang=${x}></p>',
  'no space before a spread': '<p ${s} id="b"${t} title=u></p>',
  'a value with no space after it, and no spread': '<p lang="${x}"id="b"></p>',
  'a value with no space after it, then a spread': '<p lang="${x}"${s}></p>',
  'a foreign element that closes itself': '<svg><circle ${s} id="b"/><g id="next"></g></svg>',
  'a ref, a bound one between': '<p ${r} lang=${x} id="b" ${s}></p>',
  'a ref alone': '<p ${r} lang=${x} id="b" hidden></p>',
  'its name inside a value and a longer name': '<p class="id hidden" data-id="title" ${s} aria-hidden="true"></p>',
  'written before, in capitals': '<p ID="b" HIDDEN Title=u ${s}></p>',
  'bound of several holes, then the spread': '<p id="a ${x} b" lang="id" ${s} title="u"></p>',
  'an event and a boolean, then the spread': '<p @click=${() => {}} id="b" ?hidden=${x} ${s}></p>',
  'on the second element alone': '<p id="b" hidden></p><p title="id" ${s} id="b"></p>',
  'a second element after it': '<p ${s} id="b"></p><p id="b" hidden></p>',
  'a second element with a binding of its own': '<p ${s} id="b"></p><p lang=${x} id="b" hidden></p>',
  'spread before anything, content after': '<p ${s} id="b">text id="b" ${x}</p>',
};
const BAGS = ['{}', '{ id: null }', "{ id: 'z' }", "{ '?hidden': false }", "{ '?hidden': true }", "{ id: null, title: null, '?hidden': false }", "{ title: 'v', id: undefined }"];
const CASES = Object.entries(TAGS).flatMap(([what, markup]) =>
  BAGS.flatMap((s) => (markup.includes('${t}') ? BAGS : ['{}']).flatMap((t) =>
    (markup.includes('${x}') ? ["'w'", 'null'] : ['null']).map((x) => ({ what, label: `${what}: ${markup.replaceAll('\n', ' ')} s ${s} t ${t} x ${x}`, args: `spread(${s}), spread(${t}), ${x}, () => {}`, view: `(s, t, x, r) => html\`${markup}\`` })))));

/** What `@verajs/ssr` serves, and what it said, for `calls`. Without `NODE_TEST_CONTEXT`, which would start the test harness. */
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT;
const serve = (calls) => JSON.parse(execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-'], {
  env,
  encoding: 'utf8',
  stdio: ['pipe', 'pipe', 'ignore'],
  input: `const { serializeTemplate } = await import('@verajs/ssr');
const { html } = await import(${JSON.stringify(distUrl('core'))});
const { spread } = await import(${JSON.stringify(distUrl('renderer/spread'))});
process.stdout.write(JSON.stringify([${calls.map(({ view, args }) => `serializeTemplate((${view})(${args}))`).join(',\n')}]));`,
}));
const served = serve(CASES);

const views = new Map();
const viewOf = (view) => {
  if (!views.has(view)) views.set(view, new Function('html', `return ${view};`)(html));
  return views.get(view);
};
const draw = (one, host) => renderInto(viewOf(one.view)(...new Function('spread', `return [${one.args}];`)(spread)), host);
const quiet = (work) => {
  const { warn } = console, said = [];
  console.warn = (...args) => said.push(args.join(' '));
  try { work(); } finally { console.warn = warn; }
  return said;
};
/** Every element's attributes, by name: their order is not compared. */
const read = (host) => JSON.stringify([...host.querySelectorAll('*')].map((el) => [el.localName, ...[...el.attributes].map((a) => `${a.name}=${JSON.stringify(a.value)}`).sort()]));
const page = (markup) => {
  const host = document.createElement('div');
  host.innerHTML = markup;
  return host;
};

test('served: the attributes a client render has, whatever side of the spread they are written on', () => {
  const wrong = new Map();
  let taken = 0;
  CASES.forEach((one, i) => {
    const client = document.createElement('div');
    quiet(() => draw(one, client));
    const [right, got] = [read(client), read(page(served[i]))];
    if (!right.includes('id=')) taken++;
    if (got !== right) wrong.set(one.what, [...(wrong.get(one.what) ?? []), `${one.label}\n  served ${served[i]}\n  client ${right}`]);
  });
  assert.ok(taken > 50, `CONTROL: in ${taken} cases nothing is left of the id`);
  assert.equal(wrong.size, 0, [...wrong].map(([what, rows]) => `${what}: ${rows.length} wrong, the first ${rows[0]}`).join('\n'));
});

/** The client sets a property and no attribute, so the served tag is read as it is: one attribute of each name, the last writer's. */
test('served: a spread writes over what a property before it wrote', () => {
  const one = (markup, bag, x) => ({ args: `spread(${bag}), ${x}`, view: `(s, x) => html\`${markup}\`` });
  assert.deepEqual(serve([
    one('<input .value=${x} ${s}>', "{ value: 'z' }", "'w'"),
    one('<input .value=${x} ${s}>', "{ VALUE: 'z' }", "'w'"),
    one('<input .value=${x} ${s}>', "{ value: null }", "'w'"),
    one('<input .value=${x} ${s}>', "{ id: 'z' }", "'w'"),
    one('<input .checked=${x} ${s}>', "{ '?checked': false }", 'true'),
    one('<details .open=${x} ${s}></details>', "{ '.open': true }", 'true'),
    one('<details .open=${x} ${s}></details>', "{ '?open': false }", 'true'),
    one('<input .value="a ${x}" ${s}>', "{ value: 'z' }", "'w'"),
  ]).map((markup) => markup.replaceAll(/ +(?=>)/g, '')), [
    '<input value="z">', '<input VALUE="z">', '<input>', '<input value="w" id="z">', '<input>', '<details open=""></details>', '<details></details>', '<input value="z">',
  ]);
});

test('served: a spread is written apart from what stands before it, and never into the tag\'s name', () => {
  /** A client render keeps only the first of two spreads with nothing between them, so these are asked of the server alone. */
  const spreads = ['<p ${s}${t}></p>', '<p ${s}${t} title=u></p>', '<p ${r}${t} title=u></p>'].map((markup) => ({ args: "spread({}), spread({ lang: 'y' }), null, () => {}", view: `(s, t, x, r) => html\`${markup}\`` }));
  assert.deepEqual(serve(spreads).map((markup) => read(page(markup))), ['[["p","lang=\\"y\\""]]', '[["p","lang=\\"y\\"","title=\\"u\\""]]', '[["p","lang=\\"y\\"","title=\\"u\\""]]']);
});

test('served: what a <meta> refuses of a spread does not depend on where the spread stands', () => {
  const metas = [
    ['http-equiv="refresh"', false],
    ['HTTP-EQUIV=refresh', false],
    ['http-equiv="content-security-policy"', false],
    ['name="description"', true],
    ['data-x="http-equiv"', true],
  ].flatMap(([written, takes]) => [`<meta ${written} \${s}>`, `<meta \${s} ${written}>`, `<meta \${s} lang=\${x} ${written}>`, `<meta \${t} lang=\${x} ${written} \${s}>`].map((markup) => ({ markup, takes })));
  const out = serve(metas.map(({ markup }) => ({ args: "spread({ content: 'some words' }), spread({ id: 'z' }), 'en', null", view: `(s, t, x) => html\`${markup}\`` })));
  metas.forEach(({ markup, takes }, i) => assert.equal(page(out[i]).firstElementChild.hasAttribute('content'), takes, `${markup}: ${out[i]}`));
});

test('adopted: the served element is kept, nothing is said, and it is as a client render has it', () => {
  const wrong = [];
  let asked = 0;
  CASES.forEach((one, i) => {
    asked++;
    const client = document.createElement('div');
    quiet(() => draw(one, client));
    const host = page(served[i]);
    const nodes = [...host.querySelectorAll('*')];
    const said = quiet(() => draw(one, host)).filter((line) => line.includes('hydration'));
    if (said.length || nodes.some((node, n) => host.querySelectorAll('*')[n] !== node)) wrong.push(`${one.label}: ${said[0] ?? 'another element'}`);
    else if (read(host) !== read(client)) wrong.push(`${one.label}: ${read(host)}`);
  });
  assert.deepEqual(wrong, []);
  assert.ok(asked > 300, `CONTROL: ${asked} adoptions asked`);
});
