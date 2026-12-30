/**
 * The five defects the SSR audit found, each pinned. Four are about a *server* — a thing that
 * handles more than one request, which is the condition none of them survived.
 *
 * This import installs the server environment and MUST come before anything that pulls in
 * `@verajs/renderer`.
 */
import { renderToString, renderToStringAsync, serializeTemplate } from '@verajs/ssr';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { fsPath } from '../scripts/fs-path.mjs';

const { html } = await import('@verajs/core');
const fixture = (name) => new URL(`./fixtures/ssr/${name}`, import.meta.url);

/* ── concurrent requests ──────────────────────────────────────────────────────────────────────
 * The entry tag used to be found by snapshotting the registry, awaiting the import, and diffing.
 * Two renders overlapping — the normal condition for a server — both saw both modules' new
 * registrations, and both picked the last. A request for one component was answered with another's
 * markup. Measured before the fix: both of these returned `race-b-ssr`.
 */
{
  const [a, b] = await Promise.all([
    renderToString(fixture('race-a-ssr.js')),
    renderToString(fixture('race-b-ssr.js')),
  ]);
  assert.ok(a.html.startsWith('<race-a-ssr>'), `concurrent request A got: ${a.html.slice(0, 40)}`);
  assert.ok(b.html.startsWith('<race-b-ssr>'), `concurrent request B got: ${b.html.slice(0, 40)}`);
}

/** A module that defines an element but exports nothing has to be told, not guessed at. */
{
  await assert.rejects(
    () => renderToString(fixture('attrs-parent-ssr.js'), { tag: 'no-such-tag' }),
    /no custom element definition found/,
    'an unknown tag is refused rather than substituted'
  );
}

/**
 * The entry tag is memoized per URL so a repeat render skips the import — awaiting an
 * already-cached module still costs a promise and a yield, 2.4 µs of a 9.5 µs render.
 *
 * The memo must not be reachable by naming a tag, though: the import is what *registers* the
 * component, so a first render of an unloaded module with `{ tag }` has to import it anyway. The
 * memo entry doubles as "this href has been imported", which is the only sound reason to skip.
 */
{
  const cold = await renderToString(fixture('shadow-ssr.js'), { tag: 'shadow-ssr' });
  assert.ok(cold.html.startsWith('<shadow-ssr>'), 'an explicit tag still imports the module');
  const warm = await renderToString(fixture('shadow-ssr.js'), { tag: 'shadow-ssr' });
  assert.equal(warm.html, cold.html, 'and the memoized path renders the same thing');
}

/* ── styles belong to the page that rendered them ─────────────────────────────────────────────
 * `hoistedStyles` was a flat array that no render ever scoped, so response two carried response
 * one's CSS and response fifty carried everyone's — every page shipping the whole design system,
 * and disclosing which components live on pages the visitor never asked for.
 */
{
  const first = await renderToString(fixture('styled-a-ssr.js'));
  assert.match(first.styles, /styled-a-ssr/, 'its own styles are present');

  const second = await renderToString(fixture('styled-b-ssr.js'));
  assert.match(second.styles, /styled-b-ssr/, 'its own styles are present');
  assert.doesNotMatch(second.styles, /styled-a-ssr/, 'and not the previous request’s');

  const third = await renderToString(fixture('styled-a-ssr.js'));
  assert.match(third.styles, /styled-a-ssr/, 'a repeat render still carries its styles');
  assert.doesNotMatch(third.styles, /styled-b-ssr/, 'and still only its own');
}

/* ── attributes survive the round trip ────────────────────────────────────────────────────────
 * Nested components are found by scanning the markup this module just wrote, so their attribute
 * values arrive escaped. Handing that straight to `setAttribute` gave the child `Tom &#38; Jerry`
 * and re-escaping produced `&#38;#38;` — entity codes on the page, and a mismatch against whatever
 * the client computes on hydration.
 */
{
  const { html: markup } = await renderToString(fixture('attrs-parent-ssr.js'));

  assert.ok(!/&#38;#/.test(markup), `double-escaped output: ${markup}`);
  assert.match(markup, /<p>Tom &#38; Jerry &#60;b&#62;&#34;quoted&#34;<\/p>/,
    'the child rendered exactly what the parent passed, escaped once');

  /** Single-quoted, unquoted and valueless statics all parse; none invent extra attributes. */
  assert.match(markup, /<b>single\|unquoted\|<\/b>/, `attribute forms mis-parsed: ${markup}`);
}

/* ── a slot is classified by where it is, not by what precedes it ─────────────────────────────
 * `PLAIN_ATTRIBUTE_TAIL` and the sigil test ran on any static ending the right way, wherever it
 * sat. Text ending in `total=` was written as an unquoted attribute, so the server produced
 * `<p>total="5"</p>` where the client — which hands markup to the platform's parser — produced
 * `<p>total=5</p>`.
 */
{
  assert.equal(serializeTemplate(html`<p>total=${5}</p>`), '<p>total=5</p>');
  assert.equal(serializeTemplate(html`<p>Ratio a=${1} b=${2}</p>`), '<p>Ratio a=1 b=2</p>');
  assert.equal(serializeTemplate(html`<p>set ?open=${1} and .value=${2}</p>`),
    '<p>set ?open=1 and .value=2</p>', 'sigils in text are text');

  /** And every genuine binding kind still resolves, including one spanning several slots. */
  assert.equal(serializeTemplate(html`<p class=${'x'}>t</p>`), '<p class="x">t</p>');
  assert.equal(serializeTemplate(html`<p class="a ${'b'} c" id=${'i'}>t</p>`), '<p class="a b c" id="i">t</p>');
  assert.equal(serializeTemplate(html`<p ?hidden=${true}>t</p>`), '<p hidden="">t</p>');
  assert.equal(serializeTemplate(html`<p ?hidden=${false}>t</p>`), '<p>t</p>');
  assert.equal(serializeTemplate(html`<input .value=${'v'} />`), '<input value="v" />');
  assert.equal(serializeTemplate(html`<button @click=${() => {}}>b</button>`), '<button>b</button>');
  assert.equal(serializeTemplate(html`<p class=${'x'}>total=${5}</p>`), '<p class="x">total=5</p>',
    'the tag closing puts the next slot back in text');
}

/* ── a scan for elements must not read a stylesheet ───────────────────────────────────────────
 * The shadow serializer used to concatenate its `<style>` tags with the content and hand the whole
 * string to the nested-component scan, which then read CSS as markup: a `content: "<some-comp>"`
 * was enough to have that component rendered *inside* the stylesheet.
 */
{
  const { html: markup } = await renderToString(fixture('css-tagname-ssr.js'));
  assert.ok(!markup.includes('INJECTED'), `a component was rendered inside CSS: ${markup}`);
  assert.match(markup, /<style data-vm-sheet="styles">/, 'the styles are still there');
  assert.match(markup, /injected-comp/, 'and the tag name is still in the CSS text, as written');
}

/* ── an async connectedCallback is refused, not silently emptied ──────────────────────────────
 * The recursion runs inside `String.replace`, which cannot await, so everything after the first
 * `await` in a component happens long after its markup was serialized. That rendered an empty
 * element and said nothing.
 */
{
  await assert.rejects(
    () => renderToString(fixture('async-lifecycle-ssr.js')),
    /async connectedCallback/,
    'an async lifecycle is reported rather than rendered empty'
  );
}

/* ── attributes and slotted children ──────────────────────────────────────────────────────────
 * `attributes` was a raw string spliced into the markup, so a value taken from a request could
 * close the tag and open a `<script>`. The object form escapes; the string form stays for a caller
 * who genuinely needs to write markup only they can produce.
 */
{
  const { html: markup } = await renderToString(fixture('slotted-ssr.js'), {
    attributes: { id: 'a"><script>alert(1)</script', hidden: true, skip: null, n: 3 },
  });
  assert.ok(!markup.includes('<script>'), `attribute value escaped the tag: ${markup}`);
  assert.match(markup, /hidden=""/, 'true becomes a valueless attribute');
  assert.ok(!markup.includes('skip='), 'null is omitted');
  assert.match(markup, /n="3"/, 'numbers serialize');

  const legacy = await renderToString(fixture('slotted-ssr.js'), { attributes: 'data-x="1"' });
  assert.match(legacy.html, /^<slotted-ssr data-x="1">/, 'the string form still writes through');
}

/**
 * A component built around a `<slot>` could only ever be rendered empty — the entry tag's contents
 * were the shadow template and nothing else.
 */
{
  const { html: markup } = await renderToString(fixture('slotted-ssr.js'), {
    children: '<p>slotted</p><slotted-ssr></slotted-ssr>',
  });
  assert.match(markup, /<\/template><p>slotted<\/p>/, 'children follow the shadow template');
  assert.equal(markup.split('shadowrootmode').length - 1, 2, 'a component in children renders too');
}

/* ── the tag scan reads markup, not text ──────────────────────────────────────────────────────
 * A single regex cannot tell one from the other. `>` is legal unescaped inside an attribute value,
 * and stopping at the first one cut the tag in half; a component named inside a comment or a
 * `<textarea>` was rendered into it.
 */
{
  const { html: markup } = await renderToString(fixture('adversarial-ssr.js'));

  assert.equal(markup.split('<b>MARK</b>').length - 1, 3,
    `expected exactly the three real components to render:\n${markup}`);
  assert.match(markup, /<mark-comp title="x &#62; y">/,
    'a `>` inside an attribute value keeps the whole value');
  assert.ok(!/<!--[^>]*shadowrootmode/.test(markup), 'nothing is rendered inside a comment');
  assert.ok(!/<textarea>[^<]*<mark-comp><template/.test(markup), 'nothing is rendered inside a textarea');
  /**
   * `<iframe>` and `<noscript>` are raw text in every engine, so a component named inside one is
   * never upgraded on the client — rendering it on the server would put markup on the page that the
   * browser reads as characters, and nothing would ever replace it.
   */
  assert.ok(!/<iframe>[^<]*<mark-comp><template/.test(markup), 'nothing is rendered inside an iframe');
  assert.ok(!/<noscript>[^<]*<mark-comp><template/.test(markup), 'nothing is rendered inside a noscript');
  /** Templates nest, so the skip is depth-aware rather than a search for the next closing tag. */
  assert.ok(!/<template><template>[^<]*<mark-comp><template/.test(markup), 'nothing is rendered inside nested templates');
  /** An unquoted attribute value ends at whitespace, so the tag after it is a real one. */
  assert.match(markup, /<mark-comp id="unquoted"><template/, 'a component after an unquoted attribute renders');
  assert.match(markup, /<div id="a" title="a > b">/, 'a plain element with `>` in an attribute is untouched');
}

/* ── the light-DOM path ───────────────────────────────────────────────────────────────────────
 * Far less exercised than the shadow one: no `<template>`, content becomes the element's children,
 * and styles are hoisted to the page shell as `@scope` rules instead of traveling with the markup.
 */
{
  const { html: markup, styles } = await renderToString(fixture('light-dom-ssr.js'));

  assert.ok(!markup.includes('shadowrootmode'), 'a light-DOM component renders no shadow template');
  assert.match(markup, /^<light-dom-ssr>/, 'the entry tag is the element itself');
  assert.match(markup, /<light-child data-child="">/, 'a nested light-DOM component renders, with its own attributes');
  assert.match(markup, /<i class="c">child<\/i>/, 'and its content');
  assert.match(styles, /@scope \(light-dom-ssr\)/, 'the entry hoists its styles');
  assert.match(styles, /@scope \(light-child\)/, 'and so does the nested component');
}

/** A component that renders itself is stopped, rather than running until the stack gives out. */
{
  await assert.rejects(() => renderToString(fixture('cycle-ssr.js')), /nesting exceeded/,
    'a self-rendering component is cut off');
}

/* ── structured data reaches a component ──────────────────────────────────────────────────────
 * Attributes carry strings and nothing else, so a component that takes rows, a config object or
 * anything shaped could not be server-rendered with real data — it had to be handed JSON and parse
 * it back. `props` assigns before `connectedCallback`, which is where a client parent would.
 */
{
  const url = fixture('props-ssr.js');
  const { html: markup } = await renderToString(url, { props: { rows: [{ label: 'a & b' }, { label: 'c' }] } });
  assert.match(markup, /<li>a &#38; b<\/li><li>c<\/li>/, `props did not reach the component: ${markup}`);

  const { html: bare } = await renderToString(url);
  assert.match(bare, /<ul><\/ul>/, 'and a render without them is still valid');
}

/* ── a page of several islands ────────────────────────────────────────────────────────────────
 * Each render correctly returns the styles of what *it* rendered, so two islands sharing a
 * component each carry that component's CSS and the assembled page ships it twice. A `Set` carried
 * across the calls emits each component's styles once.
 */
{
  const solo = await renderToString(fixture('island-a-ssr.js'));
  assert.equal(solo.styles.split('@scope').length - 1, 2, 'a single render is unchanged');

  const seen = new Set();
  const a = await renderToString(fixture('island-a-ssr.js'), { seen });
  const b = await renderToString(fixture('island-b-ssr.js'), { seen });
  const page = [a.styles, b.styles].filter(Boolean).join('\n');

  assert.equal(page.split('@scope (shared-badge)').length - 1, 1, 'the shared component appears once');
  assert.match(page, /@scope \(island-a-ssr\)/, 'and each island keeps its own');
  assert.match(page, /@scope \(island-b-ssr\)/);
}

/**
 * Sustained load retains nothing. Measured with `--expose-gc` this plateaus: the first few thousand
 * renders grow the heap by a couple of hundred bytes each — JIT, caches, template plans — and
 * every batch after that is flat. Asserted loosely here, since a suite cannot force a collection.
 */
{
  const url = fixture('stateful-ssr.js');
  for (let i = 0; i < 400; i++) await renderToString(url);
  const outputs = new Set();
  for (let i = 0; i < 20; i++) outputs.add((await renderToString(url)).html);
  assert.equal(outputs.size, 1, 'output stays identical across hundreds of renders');
}

/** Concurrency at volume: every response is the component that was asked for. */
{
  const results = await Promise.all([
    ...Array.from({ length: 50 }, () => renderToString(fixture('race-a-ssr.js'))),
    ...Array.from({ length: 50 }, () => renderToString(fixture('race-b-ssr.js'))),
  ]);
  const wrong = results.filter((result, index) =>
    !result.html.startsWith(index < 50 ? '<race-a-ssr>' : '<race-b-ssr>')
  );
  assert.equal(wrong.length, 0, `${wrong.length} of 100 concurrent responses were the wrong component`);
}

/* ── bounding the module URL ──────────────────────────────────────────────────────────────────
 * `import()` executes what it is given. `new URL` resolves `../` before this function sees the
 * string, so mapping a route to a component file — the obvious way to use a server renderer — puts
 * the traversal upstream of any check. `base` is where it gets caught.
 */
{
  const dir = new URL('./fixtures/ssr/', import.meta.url);
  const inside = await renderToString(new URL('hello-ssr.js', dir), { base: dir });
  assert.match(inside.html, /^<hello-ssr>/, 'a module inside the base renders');

  for (const [label, target] of [
    ['upward traversal', new URL('../../packages/core/dist/development/vera.js', dir)],
    ['an absolute path elsewhere', new URL('file:///etc/hosts.js')],
    ['a request-shaped escape', new URL(`${'../'.repeat(4)}evil.js`, dir)],
  ]) {
    await assert.rejects(() => renderToString(target, { base: dir }), /refused/, `${label} was not refused`);
  }

  /**
   * A directory written without a trailing slash is still that directory.
   *
   * `new URL('.', 'file:///app/components')` is `file:///app/` — the parent — so the bound silently
   * widened by one level and the module was imported before anything noticed. Asserted from the
   * outside: the same sibling is refused whichever way the base is spelled.
   */
  for (const spelling of [dir.href, dir.href.replace(/\/$/, '')]) {
    await assert.rejects(
      () => renderToString(new URL('../autoloader/entry.js', dir), { base: spelling }),
      /resolves outside/,
      `base "${spelling}" did not bound the directory it names`
    );
  }

  /**
   * **A STRING is bounded as `import()` will read it** (2026-11-21). The bound compared the string as written, so
   * `<base>/../x.mjs` and `<base>/%2e%2e/x.mjs` began with the base and passed, and `import()` then resolved the
   * `..` and ran a module outside it. Each escape here is a module that marks the global when it runs, so a refusal
   * that came after the import would still read red; a string inside the base still renders (the positive control).
   */
  const scratch = mkdtempSync(fsPath(new URL('./.escape-', import.meta.url)));
  try {
    writeFileSync(`${scratch}/escaped.mjs`, 'globalThis.__veraEscapedRan = true;\n');
    const bound = `${pathToFileURL(scratch).href}/inside/`;
    for (const [label, target] of [
      ['a string with ../ after the base', `${bound}../escaped.mjs`],
      ['a string with %2e%2e after the base', `${bound}%2e%2e/escaped.mjs`],
      ['a string with %2E%2E after the base', `${bound}%2E%2E/escaped.mjs`],
    ]) {
      await assert.rejects(() => renderToString(target, { base: bound }), /resolves outside/, `${label} was not refused`);
      assert.equal(globalThis.__veraEscapedRan, undefined, `${label}: the module outside the base RAN`);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  /** A bare specifier resolves through `node_modules`, which the bound cannot follow: refused, as it always was. */
  await assert.rejects(() => renderToString('@verajs/core', { base: dir.href }), /resolves outside/, 'a bare specifier was not refused');
  const asString = await renderToString(new URL('hello-ssr.js', dir).href, { base: dir.href });
  assert.match(asString.html, /^<hello-ssr>/, 'a string inside the base renders');

  /** Opt-in: a call without it behaves exactly as before. */
  const unbounded = await renderToString(new URL('hello-ssr.js', dir));
  assert.match(unbounded.html, /^<hello-ssr>/);
}

/**
 * A component that throws takes its own render down and nothing else. Rendering keeps per-render
 * bookkeeping in module state — which tags were rendered, which one is hoisting styles — so a
 * failure part-way through is exactly where that could be left dirty for the next request.
 */
{
  await assert.rejects(() => renderToString(fixture('throwing-ssr.js')), /component blew up/);

  const after = await renderToString(fixture('island-a-ssr.js'));
  assert.match(after.html, /^<island-a-ssr>/, 'the next render is unaffected');
  assert.ok(!after.styles.includes('throwing-ssr'), 'and inherits none of the failed one\'s styles');

  const again = await renderToString(fixture('island-a-ssr.js'));
  assert.equal(again.styles, after.styles, 'and stays stable');
}

/* ── injected markup cannot claim a component's prepared instance ──────────────────────────────
 * `children` and the string form of `attributes` are raw markup by design, so a caller passing
 * request data through either lets an attacker write attributes into the document being built. A
 * component that builds a child imperatively marks it, so the nested scan renders *that* instance
 * rather than a fresh one — and with a guessable marker, injected markup claimed it and won, because
 * it is already in the markup when the real child is appended and the scan reads in order.
 *
 * Asserted on the outcome rather than the mechanism: the parent's data reaches the parent's child
 * and nothing else, whatever an injected marker says.
 */
{
  const { html: markup } = await renderToString(fixture('instance-marker-ssr.js'), {
    children: '<marker-secret-ssr vera-ssr-instance="1"></marker-secret-ssr>',
  });

  const rendered = [...markup.matchAll(/<marker-secret-ssr[^>]*>(.*?)<\/marker-secret-ssr>/g)].map(([, inner]) => inner);
  assert.equal(rendered.length, 2, `expected the injected child and the real one: ${markup}`);
  assert.ok(rendered[0].includes('PUBLIC'), `the injected element took the parent's instance: ${markup}`);
  assert.ok(rendered[1].includes('SUPER-SECRET'), `the parent's own child lost its data: ${markup}`);
  /** And the marker itself is internal: nothing this module wrote may reach the page. */
  assert.ok(!/vera-ssr-[0-9a-f]{32}/.test(markup), `an internal marker reached the output: ${markup}`);
}

/**
 * **Generalized:** a failure anywhere inside a render surfaces. It is never markup.
 *
 * The case above throws straight out of `connectedCallback`, which propagates by itself. A failure
 * inside a *hook* does not: core deliberately isolates those so one bad effect cannot take out the
 * hooks beside it, and with no `'error'` insert registered it logs and carries on. In a browser
 * that is right — the next render can recover. On a server there is no next render, so the
 * component was serialized **empty**, into a 200, with a console line on a machine nobody watches.
 *
 * Each entry is a different way to fail, because the defect was never about one of them.
 */
for (const [what, file, message] of [
  ['a render callback throws', 'render-throws-ssr.js', /render blew up/],
  ['an effect throws', 'effect-throws-ssr.js', /effect blew up/],
  ['a nested child throws', 'parent-of-throwing-ssr.js', /render blew up/],
  /** A frame callback is outside core's hook isolation, so it needed catching here. */
  ['a frame callback throws', 'frame-throws-ssr.js', /frame blew up/],
]) {
  await assert.rejects(() => renderToString(fixture(file)), message, `${what}: it was swallowed`);
  await assert.rejects(
    () => renderToString(fixture(file)),
    /threw while rendering/,
    `${what}: the message does not say a render failed`
  );

  const after = await renderToString(fixture('island-a-ssr.js'));
  assert.match(after.html, /^<island-a-ssr>/, `${what}: the next render is unaffected`);
}

/* ── the wiring an app already has ────────────────────────────────────────────────────────────
 * These are configuration *combinations*, which is where the last few passes found everything:
 * options work alone and break together, or break because the app does something ordinary.
 */
{
  /** Every option at once, which nothing had ever tried. */
  const seen = new Set();
  const { html: markup } = await renderToString(fixture('combo-ssr.js'), {
    tag: 'combo-ssr',
    attributes: { id: 'x', hidden: true },
    props: { extra: 1 },
    children: '<p>slotted</p><combo-child></combo-child>',
    seen,
    base: new URL('./fixtures/ssr/', import.meta.url),
  });
  assert.match(markup, /^<combo-ssr id="x" hidden="">/, 'attributes applied');
  assert.match(markup, /<p>slotted<\/p>/, 'children placed');
  assert.equal(markup.split('shadowrootmode').length - 1, 3, 'nested and slotted components both rendered');
}


/* ── a component's own light DOM ──────────────────────────────────────────────────────────────
 * A shadow component's light-DOM content is what its `<slot>` projects. It was discarded for every
 * shadow component, so content the component put there itself was on the page in the browser and
 * missing from the server's markup — a `<slot>` rendering nothing.
 */
{
  const { html: markup } = await renderToString(fixture('lightkids-ssr.js'));
  assert.match(markup, /<\/template>own light text<\/lightkids-ssr>$/,
    `the component's own light DOM is missing: ${markup}`);
}

/**
 * And `children` arrive **before** `connectedCallback`, where a client finds them — the parser has
 * already built them when the element upgrades — so a component can read or slot them.
 */
{
  const { html: markup } = await renderToString(fixture('slotted-ssr.js'), {
    children: '<p>from the caller</p>',
  });
  assert.match(markup, /<\/template><p>from the caller<\/p>/, 'caller children follow the template');
}

/**
 * The registry refuses a second definition, as the platform does. Overwriting silently meant a
 * module defining a tag twice rendered fine on the server and threw `NotSupportedError` in the
 * browser: the server being lenient about an error is the server hiding it.
 */
{
  const { registry } = await import('@verajs/ssr');
  assert.ok(registry.has('hello-ssr'), 'a definition from an earlier render is still registered');
  assert.throws(
    () => customElements.define('hello-ssr', class extends HTMLElement {}),
    /** `NotSupportedError` is what every engine raises, and the name is the part code branches on. */
    (error) => error.name === 'NotSupportedError' && /already been used/.test(error.message),
    'redefining a tag is refused'
  );
}

/**
 * A `<template>` is a blueprint, not live DOM: the parser builds its content into a fragment and
 * never upgrades custom elements inside it. Rendering one there produced markup the client would
 * never produce, inside content whose whole purpose is to be stamped out later.
 */
{
  const { html: markup } = await renderToString(fixture('inert-ssr.js'));
  assert.equal(markup.split('<b>MARK</b>').length - 1, 1,
    `a component inside an inert <template> was rendered:\n${markup}`);
  assert.match(markup, /<template id="t"><inert-mark><\/inert-mark><\/template>/,
    'the blueprint is left exactly as written');
}

/** Named slots and a nested inert template together, with caller children slotted in. */
{
  const { html: markup } = await renderToString(fixture('slots-ssr.js'), {
    children: '<h1 slot="head">H</h1><p>body</p>',
  });
  assert.match(markup, /<slot name="head"><\/slot>/, 'named slots survive');
  assert.match(markup, /<template id="tpl"><p>inert<\/p><\/template>/, 'an inert template is untouched');
  assert.match(markup, /<\/template><h1 slot="head">H<\/h1><p>body<\/p>/, 'children are placed for slotting');
}

/* ── a routed component ───────────────────────────────────────────────────────────────────────
 * `initRouter` threw `window is not defined`, so the app shell of every routed app — the exact
 * thing server rendering exists for — could not be server-rendered at all. The router is careful to
 * be *importable* in Node and says so; nothing made it *runnable*.
 *
 * The shell renders. A route's content does not, because the shim holds a string rather than a
 * tree and the router looks for its `[view]` outlet by query — render the route yourself and pass
 * it as `children`.
 */
{
  const { html: markup } = await renderToString(fixture('routed-ssr.js'));
  assert.match(markup, /<nav><a route href="\/">Home<\/a><\/nav>/, 'the shell renders');
  assert.match(markup, /<main view="main"><\/main>/, 'the outlet is present for the client to fill');
}

/* ── what a component returns from render() ───────────────────────────────────────────────────
 * A string used to be written straight into `innerHTML`, so a component returning `'<b>raw</b>'`
 * produced real elements on the server and the escaped text `&lt;b&gt;raw…` in the browser —
 * different content on the two paths, and an injection the client does not have the moment any of
 * that string comes from data. A number returned nothing here and `42` there.
 */
{
  const url = fixture('returns-ssr.js');

  const string = await renderToString(url, { tag: 'ret-string' });
  assert.ok(!string.html.includes('<b>raw string</b>'), `a returned string was written as markup: ${string.html}`);
  assert.match(string.html, /&#60;b&#62;raw string/, 'it is escaped, as the client escapes it');

  const number = await renderToString(url, { tag: 'ret-number' });
  assert.match(number.html, /open">42</, 'a returned number renders');

  const nothing = await renderToString(url, { tag: 'ret-null' });
  assert.match(nothing.html, /open"><\/template>/, 'null renders nothing');
}

/**
 * Bad options name the option. Getting one wrong used to surface an internal —
 * `markup.includes is not a function` for `children: 5`, `seen?.has is not a function` for an
 * array, `Cannot find package 'undefined'` for a missing URL — none of which names what the caller
 * got wrong.
 */
{
  const url = fixture('hello-ssr.js');
  await assert.rejects(() => renderToString(), /`url` must be a module URL[\s\S]*\(ssr-option\)$/);
  await assert.rejects(() => renderToString(url, { children: 5 }), /`children` must be a markup string/);
  await assert.rejects(() => renderToString(url, { seen: [] }), /`seen` must be a Set/);
  await assert.rejects(() => renderToString(url, { attributes: ['a'] }), /`attributes` must be an object/);
  await assert.rejects(() => renderToString(url, { props: 'x' }), /`props` must be an object/);

  const fine = await renderToString(url, { attributes: 'id="x"', children: '', props: {}, seen: new Set() });
  assert.match(fine.html, /^<hello-ssr id="x">/, 'valid options are unaffected');
}

/**
 * **A name that is not an option is refused too** (`ssr-option-unknown`), in both entry points: `timeOut`, `prop` or
 * `attrs` reads like the real thing and configured nothing, so the page rendered with the default and said nothing.
 * The message lists the options, read from the checks themselves.
 */
{
  const url = fixture('hello-ssr.js');
  for (const name of ['timeOut', 'prop', 'attrs', 'child', 'Static', 'url']) {
    await assert.rejects(() => renderToString(url, { [name]: 1 }), new RegExp(`"${name}" is not an option[\\s\\S]*\\(ssr-option-unknown\\)$`), `${name} was not refused`);
    await assert.rejects(() => renderToStringAsync(url, { [name]: 1 }), /\(ssr-option-unknown\)$/, `${name} was not refused (async)`);
  }
  await assert.rejects(() => renderToString(url, { timeOut: 1 }), /tag, attributes, props, children, seen, base, location, static, timeout/);
  /** CONTROL: every real option, together, renders. */
  const all = await renderToString(url, { tag: 'hello-ssr', attributes: {}, props: {}, children: '', seen: new Set(), location: 'https://example.test/', static: false, timeout: 100 });
  assert.match(all.html, /^<hello-ssr/);
}

/* ── the shim as a DOM ────────────────────────────────────────────────────────────────────────
 * Building content with `createElement`/`appendChild` instead of a template is ordinary code.
 * `appendChild` took only the node's `innerHTML`, so `<span>kid</span>` arrived as `kid` — the
 * element itself discarded — and `textContent` escaped on the way in without decoding on the way
 * out, so reading back what had just been written gave `&#60;b&#62;`.
 */
{
  const element = globalThis.document.createElement('div');
  element.textContent = '<b>&</b>';
  assert.equal(element.textContent, '<b>&</b>', 'textContent round-trips');
  assert.match(element.innerHTML, /&#60;b&#62;/, 'and is escaped in the markup');

  const host = globalThis.document.createElement('div');
  const child = globalThis.document.createElement('span');
  child.setAttribute('class', 'c');
  child.textContent = 'kid';
  host.appendChild(child);
  assert.equal(host.innerHTML, '<span class="c">kid</span>', 'appendChild keeps the element');

  /** A raw-text element stores its content as written, because CSS is not markup. */
  const style = globalThis.document.createElement('style');
  style.textContent = '.a > .b {}';
  assert.equal(style.textContent, '.a > .b {}', 'a stylesheet is untouched');
}

/* ── every option is refused by name when it is the wrong type ─────────────────────────────────
 * A wrong option should say which one and what it should be, rather than failing later somewhere
 * unrelated. `props` used to accept an **array**: `Object.assign(element, rows)` sets a property
 * named `0`, so passing rows straight through instead of `{ rows }` assigned nothing anyone meant
 * and said nothing about it.
 */
{
  for (const [label, options, expected] of [
    ['attributes as an array', { attributes: ['a'] }, /`attributes`/],
    ['attributes as a number', { attributes: 5 }, /`attributes`/],
    ['children as a number', { children: 5 }, /`children`/],
    ['props as an array', { props: ['a'] }, /`props`/],
    ['props as a string', { props: 'a' }, /`props`/],
    ['props as null', { props: null }, /`props`/],
    ['seen as an array', { seen: [] }, /`seen`/],
    ['seen as a Map', { seen: new Map() }, /`seen`/],
    ['tag as a number', { tag: 5 }, /`tag`/],
  ]) {
    await assert.rejects(
      () => renderToString(fixture('hello-ssr.js'), options),
      expected,
      `${label} was not refused by name`
    );
  }

  /** And the awkward-but-legal ones are not refused, because they are legal. */
  const circular = { n: 1 };
  circular.self = circular;
  for (const [label, props] of [
    ['a function value', { onThing: () => {} }],
    ['a symbol value', { sym: Symbol('s') }],
    ['a circular object', { data: circular }],
    ['a Map value', { rows: new Map([['a', 1]]) }],
    ['an undefined value', { missing: undefined }],
  ]) {
    const { html: markup } = await renderToString(fixture('hello-ssr.js'), { props });
    assert.match(markup, /^<hello-ssr>/, `props with ${label} should render`);
  }
}

/* ── one request's URL must not reach another's render ─────────────────────────────────────────
 * `globalThis.location` is process-global and a request is not. The documented way to render a
 * route used to be to assign to it and call `renderToString`, which is safe only until two requests
 * overlap: the call awaits `import(href)`, and on a module's first import that await yields, so
 * whichever request assigned last won for every render after it.
 *
 * Measured before the fix, with three concurrent first-time imports: **two of three rendered
 * another request's path**. That is a page answered with someone else's data.
 */
{
  const dir = mkdtempSync(fsPath(new URL('./.location-', import.meta.url)));
  try {
    /** Three distinct modules, so each request's `await import()` genuinely yields. */
    const paths = ['/alpha', '/beta', '/gamma'];
    for (let i = 0; i < paths.length; i++) {
      writeFileSync(
        `${dir}/loc${i}.js`,
        `import { init, html } from '@verajs/core';
customElements.define('loc${i}-ssr', class extends HTMLElement {
  connectedCallback() { init({ host: this, shadow: 'open' }, () => () => html\`<p>\${globalThis.location.pathname}</p>\`); }
});
export default customElements.get('loc${i}-ssr');
`
      );
    }

    const rendered = await Promise.all(
      paths.map(async (path, i) => {
        const { html: markup } = await renderToString(pathToFileURL(`${dir}/loc${i}.js`), { location: path });
        return markup.match(/<p>([^<]*)<\/p>/)?.[1];
      })
    );
    assert.deepEqual(rendered, paths, 'a concurrent render was answered with another request’s path');

    /** And the process global is left exactly as it was found. */
    const before = globalThis.location.pathname;
    await renderToString(pathToFileURL(`${dir}/loc0.js`), { location: '/somewhere/else' });
    assert.equal(globalThis.location.pathname, before, 'the render did not restore the shared location');

    /**
     * Every part a component might read, not just the path: a shell reads the query for a page
     * number and the hash for a deep link, and a full URL has to bring its host with it.
     */
    writeFileSync(
      `${dir}/parts.js`,
      `import { init, html } from '@verajs/core';
customElements.define('parts-ssr', class extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      const l = globalThis.location;
      return () => html\`<p>\${[l.pathname, l.search, l.hash, l.host].join('|')}</p>\`;
    });
  }
});
export default customElements.get('parts-ssr');
`
    );
    const partsUrl = pathToFileURL(`${dir}/parts.js`);
    const read = async (location) =>
      (await renderToString(partsUrl, { location })).html.match(/<p>([^<]*)<\/p>/)?.[1];

    assert.equal(await read('/a/b?x=1#top'), '/a/b|?x=1|#top|localhost', 'a path did not set every part');
    assert.equal(
      await read('https://example.test/deep?q=1#f'),
      '/deep|?q=1|#f|example.test',
      'a full URL did not bring its host'
    );
    assert.equal(await read('/plain'), '/plain|||localhost', 'a bare path left a stale query or hash');
    /** As a browser at that address has it: a request line's path may begin with two slashes, and names no host. */
    for (const [asked, path] of [['//example.test/deep?q=1', '//example.test/deep'], ['/\\example.test/deep?q=1', '//example.test/deep'], ['///example.test?q=1', '///example.test'], ['\t //example.test/deep?q=1', '//example.test/deep'], ['\0/\t/example.test/deep?q=1', '//example.test/deep'], ['/a/../b?q=1', '/b']])
      assert.equal(await read(asked), `${path}|?q=1||localhost`, asked);
    assert.equal(await read(new URL('https://example.test//deep')), '//deep|||example.test', 'a URL object keeps its host');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/* ── the title a render produced belongs to that render ────────────────────────────────────────
 * Setting `document.title` is how a shell names its page, and what a router's `title` option does.
 * It is also a process global, so the value one render produced sat there for the next to read —
 * and a caller doing the obvious thing (`await renderToString(...)`, then `document.title`) got
 * whichever request happened to finish last.
 */
{
  const dir = mkdtempSync(fsPath(new URL('./.title-', import.meta.url)));
  try {
    writeFileSync(
      `${dir}/titled.js`,
      `import { init, html } from '@verajs/core';
customElements.define('titled-ssr', class extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      document.title = this.getAttribute('page-title') ?? 'untitled';
      return () => html\`<p>ok</p>\`;
    });
  }
});
export default customElements.get('titled-ssr');
`
    );
    const url = pathToFileURL(`${dir}/titled.js`);
    await renderToString(url, { attributes: { 'page-title': 'warm' } });

    const before = globalThis.document.title;
    const results = await Promise.all(
      ['A', 'B', 'C'].map((name) => renderToString(url, { attributes: { 'page-title': `Page ${name}` } }))
    );
    assert.deepEqual(
      results.map((result) => result.title),
      ['Page A', 'Page B', 'Page C'],
      'a render was given another render’s title'
    );
    assert.equal(globalThis.document.title, before, 'the render left its title on the shared document');

    /**
     * And a render that **throws** puts them back too, which is every path except the one that
     * matters most: a failed request is followed by others exactly as a successful one is.
     */
    writeFileSync(
      `${dir}/doomed.js`,
      `import { init, html } from '@verajs/core';
customElements.define('doomed-ssr', class extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      document.title = 'set by a doomed render';
      return () => { throw new Error('boom'); };
    });
  }
});
export default customElements.get('doomed-ssr');
`
    );
    const titleBefore = globalThis.document.title;
    const pathBefore = globalThis.location.pathname;
    await assert.rejects(
      () => renderToString(pathToFileURL(`${dir}/doomed.js`), { location: '/doomed' }),
      /threw while rendering/
    );
    assert.equal(globalThis.document.title, titleBefore, 'a failed render leaked its title');
    assert.equal(globalThis.location.pathname, pathBefore, 'a failed render leaked its URL');

    /** A component that sets no title still reports one, so a shell never has to branch. */
    const untouched = await renderToString(fixture('hello-ssr.js'));
    assert.equal(typeof untouched.title, 'string', '`title` must always be a string');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/* ── one request's CSS must not accumulate into the next ───────────────────────────────────────
 * `@verajs/styles` hoists a light-DOM component's CSS **once per class, ever**, so a tag's sheets
 * are established by whichever render reached it first and must persist for every render after —
 * which is why the collection is not simply cleared per render.
 *
 * A component that appends its own `<style>` each render instead had no such guard, so its sheets
 * accumulated per **process**: request thirty shipped thirty-four rules, thirty-three of them
 * belonging to earlier requests, and the map grew without bound.
 */
{
  const dir = mkdtempSync(fsPath(new URL('./.hoist-', import.meta.url)));
  try {
    writeFileSync(
      `${dir}/grow.js`,
      `import { init, html } from '@verajs/core';
let n = 0;
customElements.define('grow-ssr', class extends HTMLElement {
  connectedCallback() {
    init(this, () => {
      const style = document.createElement('style');
      style.textContent = \`.t\${n++} { color: red }\`;
      document.head.appendChild(style);
      return () => html\`<p>x</p>\`;
    });
  }
});
export default customElements.get('grow-ssr');
`
    );
    const url = pathToFileURL(`${dir}/grow.js`);
    const rules = [];
    for (let i = 0; i < 12; i++) {
      const { styles } = await renderToString(url);
      rules.push((styles.match(/\.t\d+/g) ?? []).length);
    }
    assert.deepEqual(
      [...new Set(rules)],
      [1],
      `a render shipped another render's CSS — rule counts were ${rules.join(',')}`
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  /** And the ordinary light-DOM component still ships its CSS on every render, as it must. */
  const scoped = new URL('../examples/kitchen-sink/components/sink-scoped.js', import.meta.url);
  const sizes = [];
  for (let i = 0; i < 3; i++) sizes.push((await renderToString(scoped, { tag: 'sink-scoped' })).styles.length);
  assert.ok(sizes.every((size) => size === sizes[0] && size > 0), `styles varied across renders: ${sizes.join(',')}`);
}

/**
 * **Last on purpose.** Displacing the renderer is a global side effect with no way back — the check
 * compares against the entry this module registered when it loaded, and re-registering makes a
 * different one. Every case above it would fail with the very error it is asserting.
 */
/**
 * An app entry doing the ordinary thing — `wire({ on: 'render', fn: renderer, priority: 50 })` — displaces the server renderer
 * the moment that module is imported server-side, because the server renderer is at priority 50 and
 * a taken priority replaces. Every component then rendered empty, with no error and nothing in the
 * output to suggest why.
 */
{
  const { wire } = await import('@verajs/core');
  wire({ on: 'render', fn: () => {}, priority: 50 });
  await assert.rejects(
    () => renderToString(fixture('hello-ssr.js')),
    /server renderer has been replaced/,
    'a displaced renderer is reported rather than rendering everything empty'
  );
}

console.log('ssr request isolation ok — concurrency, per-page styles, attribute round trip, slot position');

/* ── which module actually needs the shims first ───────────────────────────────────────────────
 * The header said "before anything that imports `@verajs/core`", and core turns out to be
 * order-independent. `@verajs/renderer` is the one that is not: it builds two shared `TreeWalker`s
 * at import time, and a component reaches it through `keyed` or `hold`. Asserted from the outside,
 * in child processes, because import order is a property of a module graph rather than of a call.
 */
{
  const attempt = (script) => {
    try {
      execFileSync(process.execPath, ['--conditions', 'development', '--input-type=module', '-e', script], {
        cwd: fsPath(new URL('..', import.meta.url)),
        stdio: 'pipe',
      });
      return null;
    } catch (error) {
      return String(error.stderr ?? '').split('\n').filter(Boolean)[0] ?? 'threw';
    }
  };

  for (const name of ['@verajs/core', '@verajs/styles', '@verajs/router']) {
    assert.equal(
      attempt(`await import('${name}'); await import('@verajs/ssr');`),
      null,
      `${name} should be order-independent, and the README says which ones are`
    );
  }

  assert.ok(
    attempt("await import('@verajs/renderer'); await import('@verajs/ssr');"),
    'the renderer no longer needs the shims first — the README says it does'
  );
  assert.equal(
    attempt("await import('@verajs/ssr'); await import('@verajs/renderer');"),
    null,
    'the documented order must work'
  );
}
