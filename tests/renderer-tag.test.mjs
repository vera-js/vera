/**
 * `@verajs/renderer/tag` — an element whose tag name is decided at runtime.
 *
 * A template renderer bakes tag names into its statics; that is what template identity is. So a
 * runtime tag becomes part of the statics *before* the renderer sees the template, and everything
 * downstream — the renderer, `@verajs/ssr`, hydration — receives an ordinary template and is
 * unaware this exists. These tests hold both halves of that: that it works, and that nothing
 * downstream had to learn anything.
 *
 * Tests BUILT artifacts, development AND production (see ./dist.mjs).
 */
import { hydrating } from './hydration.mjs';
import { load, isProduction } from './dist.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;

const { renderInto } = await load('renderer');
const { html, tag } = await load('renderer/tag');

const into = () => {
  const container = dom.window.document.createElement('div');
  dom.window.document.body.appendChild(container);
  return container;
};
const read = (container) => container.innerHTML.replace(/<!---->/g, '');

const HEADING = { 1: tag`h1`, 2: tag`h2`, 3: tag`h3` };

test('a tagged template renders the tag it was given, and updates in place', () => {
  const container = into();
  const draw = (level, text) =>
    renderInto(html`<section><${HEADING[level]} class="t">${text}</${HEADING[level]}></section>`, container);

  draw(1, 'one');
  const first = container.querySelector('.t');
  assert.equal(read(container), '<section><h1 class="t">one</h1></section>');

  draw(1, 'ONE');
  assert.equal(read(container), '<section><h1 class="t">ONE</h1></section>');
  assert.equal(container.querySelector('.t'), first, 'the same tag updates in place');

  draw(3, 'three');
  assert.equal(read(container), '<section><h3 class="t">three</h3></section>');
  assert.notEqual(container.querySelector('.t'), first, 'a different tag is a different element');
});

/**
 * The cache is what makes the first assertion above possible: `_shape === value.strings` is the
 * renderer's identity check, so a fresh statics array per render would rebuild the subtree every
 * time. Asserted through identity rather than through the cache, which is private.
 */
test('the spliced statics are stable per tag, and distinct between tags', () => {
  /**
   * **One call site.** The cache hangs off the call site's own `strings` array, so two template
   * literals in the source are two entries however identical they look — which is right for real
   * code, where a template lives at one place in a render function, and is the thing that catches
   * people writing tests for it.
   */
  const make = (level, text) => html`<${HEADING[level]}>${text}</${HEADING[level]}>`;
  const one = make(1, 'x');
  const again = make(1, 'y');
  const other = make(2, 'x');
  assert.equal(one.strings, again.strings, 'the same tag reuses its statics');
  assert.notEqual(one.strings, other.strings, 'a different tag gets its own');
  assert.equal(one.values.length, 1, 'the tag is a static, not a binding');
});

test('a template with no tag in it is the ordinary shape', () => {
  const result = html`<p>${'x'}</p>`;
  assert.equal(result._$litType$, 1);
  assert.deepEqual([...result.strings], ['<p>', '</p>']);
  assert.deepEqual(result.values, ['x']);
});

/**
 * The JSX half. A capitalized JSX tag compiles to `H({…})`, and a tag *is* that function — so the
 * same value works in both notations with no compiler change. This is the call the transform emits.
 */
test('a tag is a JSX component, and maps React names the way the transform does', () => {
  const container = into();
  const draw = (level, props) => renderInto(html`<section>${HEADING[level](props)}</section>`, container);

  draw(1, { className: 'title', children: ['one'] });
  assert.equal(read(container), '<section><h1 class="title">one</h1></section>');

  draw(1, { className: 'title', hidden: true, children: ['one'] });
  assert.equal(read(container), '<section><h1 class="title" hidden="">one</h1></section>');

  /** The case that makes the mapping a correctness matter rather than an ergonomic one. */
  draw(1, { className: 'title', hidden: false, children: ['one'] });
  assert.equal(
    container.querySelector('h1').hasAttribute('hidden'),
    false,
    'hidden={false} must not disable — raw, it becomes the attribute hidden="false"'
  );

  draw(2, { className: 'title', children: ['two'] });
  assert.equal(read(container), '<section><h2 class="title">two</h2></section>');
});

/**
 * **A prop named like an `Object.prototype` member reaches the element** — `constructor`, `toString` and the rest were
 * looked up in plain object tables, answered with the prototype's FUNCTION, refused as a name and silently dropped.
 * And `__proto__` is still no prop: it never reaches `spread`, and no prototype changes.
 */
test('props named like Object.prototype members arrive, and __proto__ is still refused', () => {
  const H = tag`h1`;
  const container = into();
  const warn = console.warn;
  console.warn = () => {};
  try {
    const props = { constructor: 'c', toString: 't', valueOf: 'v' };
    Object.defineProperty(props, '__proto__', { value: { polluted: true }, enumerable: true, configurable: true, writable: true });
    renderInto(H(props), container);
  } finally {
    console.warn = warn;
  }
  const h1 = container.querySelector('h1');
  assert.equal(h1.getAttribute('constructor'), 'c');
  assert.equal(h1.getAttribute('tostring'), 't');
  assert.equal(h1.getAttribute('valueof'), 'v');
  assert.equal(h1.hasAttribute('__proto__'), false, '__proto__ is not written');
  assert.equal(Object.getPrototypeOf(h1), dom.window.HTMLHeadingElement.prototype, 'and no prototype changed');
  assert.equal({}.polluted, undefined, 'nor any shared one');
});

/**
 * **`tag('h1')` is refused in every build.** Called as a function rather than a tagged template, production read the
 * string's first character as the first static and named an `<h>` — a wrong element that development, which always
 * threw, never showed.
 */
/** The three refusals made in EVERY build: development explains and names the code, production prints the code-only line. */
const refusal = (code, words) => (isProduction ? new RegExp(`^(?:Type)?Error: tag: https://verajs\\.dev/e/${code}$`) : new RegExp(`tag: ${words}[\\s\\S]*\\(${code}\\)$`));
test('a tag called as a function is refused in every build, never a wrong element', () => {
  assert.throws(() => tag('h1'), refusal('tag-called', 'expected a template literal'));
  assert.throws(() => tag(['h1']), refusal('tag-called', 'expected a template literal'), 'an array without .raw is no template either');
  assert.doesNotThrow(() => tag(Object.assign(['h1'], { raw: ['h1'] })), 'a hand-built template is still accepted');
});

/**
 * **A void tag renders ONE element.** The component wrote an end tag and a child hole after every name, so
 * `` tag`br` `` rendered `<br></br>` — two `<br>`s by the parser's rule — and `` tag`input` ``'s child anchor landed
 * as a stray sibling after the input.
 */
test('a void tag renders one element, with no end tag and no stray child', () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const name of ['br', 'input', 'img', 'hr']) {
      const T = tag(Object.assign([name], { raw: [name] }));
      const container = into();
      renderInto(T({ title: 't' }), container);
      assert.equal(container.querySelectorAll(name).length, 1, `<${name}>: exactly one`);
      assert.equal(read(container), `<${name} title="t">`, `<${name}>: nothing after it`);
    }
  } finally {
    console.warn = warn;
  }
  const H = tag`h1`;
  const container = into();
  renderInto(H({ children: ['x'] }), container);
  assert.equal(read(container), '<h1>x</h1>', 'CONTROL: a non-void tag keeps its content and end tag');
});

/**
 * **A custom-element tag maps props the way compiled JSX does** — `<my-el foo={x}>` compiles to `.foo`, `disabled={d}`
 * to `.disabled` (the component's own prop, not the HTML boolean), while `data-*`/`aria-*` and `class`/`for` stay
 * attributes. The tag mapped them by the HTML-control rules, so `foo` became an attribute and `disabled` a `?boolean`.
 */
test('a custom-element tag maps props as compiled JSX does', () => {
  const T = tag`my-tag-el`;
  const container = into();
  const heard = [];
  const fn = (event) => heard.push(event.type);
  renderInto(T({ foo: { deep: 1 }, disabled: false, className: 'c', htmlFor: 'f', 'data-x': 'd', 'aria-label': 'a', onPick: fn }), container);
  const el = container.querySelector('my-tag-el');
  assert.deepEqual(el.foo, { deep: 1 }, 'an identifier prop arrives as a PROPERTY, by identity');
  assert.equal(el.disabled, false, '`disabled` is its own prop');
  assert.equal(el.hasAttribute('disabled'), false);
  assert.equal(el.getAttribute('class'), 'c');
  assert.equal(el.getAttribute('for'), 'f');
  assert.equal(el.getAttribute('data-x'), 'd');
  assert.equal(el.getAttribute('aria-label'), 'a');
  assert.equal(el.hasAttribute('foo'), false, 'no attribute for a prop');
  el.dispatchEvent(new dom.window.Event('pick'));
  assert.deepEqual([heard, 'onPick' in el, el.hasAttribute('onpick')], [['pick'], false, false], '`onPick` is a listener, no prop');
  const H = tag`button`;
  const plain = into();
  renderInto(H({ disabled: false }), plain);
  assert.equal(plain.querySelector('button').hasAttribute('disabled'), false, 'CONTROL: a built-in keeps the boolean rule');
});

test('an object style is refused in development, as the compiler refuses it', { skip: isProduction && 'a development check' }, () => {
  const H = tag`p`;
  assert.throws(() => H({ style: { color: 'red' } }), /tag: style expects a STRING[\s\S]*\(style-object\)$/);
});

/**
 * **A tag stands in tag position only.** It was spliced wherever it appeared — as text, an attribute value, or an
 * attribute NAME (`<p ${T}=${v}>`), which went around the renderer's refusal of a name expression.
 */
test('a tag outside tag position is refused in development', { skip: isProduction && 'a development check' }, () => {
  const T = tag`title`;
  assert.throws(() => html`<p ${T}=${'v'}>x</p>`, /may only stand in tag position/, 'an attribute name');
  assert.throws(() => html`<p>${T}</p>`, /may only stand in tag position/, 'text');
  assert.throws(() => html`<p class=${T}>x</p>`, /may only stand in tag position/, 'an attribute value');
  const H = tag`h2`;
  assert.doesNotThrow(() => html`<${H} class="t">x</${H}>`, 'CONTROL: tag position, open and close');
});

test('a void tag given children is refused in development — they would vanish', { skip: isProduction && 'a development check' }, () => {
  const BR = tag`br`;
  assert.throws(() => BR({ children: ['lost'] }), /tag: <br> is a void element — it has no end tag and takes no children, so children given to it would vanish[\s\S]*\(void-children\)$/);
  assert.doesNotThrow(() => BR({ children: [] }), 'an empty list is no content');
  assert.doesNotThrow(() => BR({}), 'nor is none');
});

test('a JSX tag with no props renders bare', () => {
  const container = into();
  renderInto(html`<section>${HEADING[1]()}</section>`, container);
  assert.equal(read(container), '<section><h1></h1></section>');
});

/**
 * **A string can never become a tag.** Only another tag may be interpolated, so the set of tags an
 * app can produce is fixed by its source. That is what keeps a tag out of reach of a request — the
 * same reasoning behind there being no `unsafeHTML` — and it is incidentally what bounds the cache.
 */
test('a string cannot become a tag', () => {
  for (const hostile of ['img src=x onerror=alert(1)', 'h1', '', 'div class="x"']) {
    assert.throws(() => tag`${hostile}`, refusal('tag-interpolation', 'only another tag may be interpolated'), JSON.stringify(hostile));
  }
});

/**
 * **A tag's TEXT is a name, not markup — and the collision that made it matter.**
 *
 * Spliced statics key on `` `${i}:${text};` `` per tag, joined with separators the text was free
 * to contain. So two DIFFERENT tag assignments at one call site could derive the same key and
 * reuse each other's markup: at a two-tag site, `(a, "b;1:c")` and `("a;1:b", c)` both derive
 * `"0:a;1:b;1:c;"`, and the second render came back as the FIRST one's DOM.
 *
 * Escaping the separators would have closed that one collision. Constraining the name closes the
 * class — no name can contain a separator, so no key can be ambiguous — and it makes the export
 * deliver what it is called, since `` tag`div onclick=x` `` was producing markup rather than a tag.
 */
test('a tag names one element, and nothing else becomes markup', () => {
  /** A real tagged-template call, built at runtime so a case can supply an arbitrary text. */
  const named = (text) => tag(Object.assign([text], { raw: [text] }));
  for (const name of ['h1', 'div', 'my-widget', 'x.y', 'a_b', 'H1']) {
    assert.doesNotThrow(() => named(name), `${name} is a legal element name`);
  }
  /** NON-ZERO CONTROL: the accepting half must accept, or the refusing half proves nothing. */
  assert.equal(typeof tag`h1`, 'function', 'the ordinary case must still work');

  for (const bad of ['a;1:b', 'div onclick=x', '<p>', 'a b', '', '1h', 'a:b', 'a;b'])
    assert.throws(() => named(bad), refusal('tag-name', '.* is not an element name'), JSON.stringify(bad));
});

/**
 * The collision itself, stated as behavior rather than as a rule about names — so that a future
 * rewrite which widens the grammar cannot pass this by keeping the regex and losing the property.
 */
test('two tag assignments at one call site cannot reuse each other\'s markup', () => {
  const draw = (X, Y) => html`<${X}>text</${Y}>`;
  /** The colliding pair, refused at construction now. Both spellings must be impossible. */
  const named = (text) => tag(Object.assign([text], { raw: [text] }));
  assert.throws(() => draw(tag`a`, named('b;1:c')), refusal('tag-name', '.* is not an element name'));
  assert.throws(() => draw(named('a;1:b'), tag`c`), refusal('tag-name', '.* is not an element name'));

  /** And legal tags at the same call site still render as themselves. */
  const first = into();
  renderInto(draw(tag`i`, tag`i`), first);
  assert.equal(read(first), '<i>text</i>');
  const second = into();
  renderInto(draw(tag`b`, tag`b`), second);
  assert.equal(read(second), '<b>text</b>', 'the second assignment must not inherit the first');
});

test('a tag may be composed from other tags', () => {
  const h = tag`h`;
  const one = tag`${h}1`;
  const container = into();
  renderInto(html`<${one}>x</${one}>`, container);
  assert.equal(read(container), '<h1>x</h1>');
});

test('bindings on a dynamic element behave like bindings anywhere', () => {
  const container = into();
  const draw = (level, title, hidden) =>
    renderInto(html`<${HEADING[level]} title=${title} ?hidden=${hidden}>x</${HEADING[level]}>`, container);
  draw(1, 'a', false);
  assert.equal(read(container), '<h1 title="a">x</h1>');
  draw(1, null, true);
  assert.equal(read(container), '<h1 hidden="">x</h1>');
});

/* ── nothing downstream had to learn anything ────────────────────────────────────────────────── */
/**
 * The splice happens before the renderer or the serializer sees the template, so both receive an
 * ordinary one. That is the whole design, and this is what holds it: the server's markup for a
 * dynamic tag, and a client adopting it.
 *
 * The server half runs in a subprocess because `@verajs/ssr` installs DOM globals that jsdom's
 * would fight over.
 */
{
  const { execFileSync } = await import('node:child_process');
  const server = JSON.parse(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
        import { serializeTemplate } from '@verajs/ssr';
        const { html, tag } = await import('@verajs/renderer/tag');
        const H = { 1: tag\`h1\`, 2: tag\`h2\` };
        const view = (level, text) => html\`<section><\${H[level]} class="t">\${text}</\${H[level]}></section>\`;
        process.stdout.write(JSON.stringify({
          one: serializeTemplate(view(1, 'one')),
          two: serializeTemplate(view(2, 'two')),
          jsx: serializeTemplate(html\`<section>\${H[1]({ className: 't', children: ['one'] })}</section>\`),
        }));
      `,
      ],
      { cwd: new URL('..', import.meta.url), encoding: 'utf8' }
    )
  );

  test('the server renders a dynamic tag as ordinary markup', () => {
    assert.equal(server.one, '<section><h1 class="t">one</h1></section>');
    assert.equal(server.two, '<section><h2 class="t">two</h2></section>');
  });

  test('and the JSX form serializes identically to the tagged-template form', () => {
    assert.equal(server.jsx, server.one, 'the two notations must not disagree on the server either');
  });

  test('a client adopts the server markup for a dynamic tag', async () => {
    const hydratingRender = await hydrating();
    const container = into();
    container.innerHTML = server.one;
    const adopted = container.querySelector('.t');

    const draw = (level, text) =>
      hydratingRender(
        html`<section><${HEADING[level]} class="t">${text}</${HEADING[level]}></section>`,
        container
      );

    draw(1, 'one');
    assert.equal(container.contains(adopted), true, 'the server node was adopted, not rebuilt');

    draw(1, 'updated');
    assert.equal(container.querySelector('.t'), adopted, 'and it updates in place afterwards');
    assert.equal(read(container), '<section><h1 class="t">updated</h1></section>');
  });
}
