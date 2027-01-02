/**
 * **A class that owns its children keeps them on the server too.** With `@verajs/renderer/slots` wired, the server holds a
 * component's children out before its setup and puts what no `<slot>` took into a hidden element. The client's slots
 * module never captures the children of a class with `static ownsChildren = true` (or `define({ ownsChildren: true })`),
 * so in the browser nobody would take them out again: the server reads the same static and leaves them where they were
 * written, with no statement of a light tree on the host. CONTROLS: the same component without the declaration still
 * has its children in the hidden element, and a host with a `<slot>` is distributed as before.
 */
import { renderToString } from '@verajs/ssr';
import { wire } from '@verajs/core';
import assert from 'node:assert/strict';
import test from 'node:test';

const { slots } = await import('@verajs/renderer/slots');
wire([slots]);

const CHILDREN = '<b>one</b>text<b>two</b>';
const served = async (name) => (await renderToString(new URL(`./fixtures/ssr/${name}.js`, import.meta.url), { children: CHILDREN })).html;

for (const name of ['owns-children-ssr', 'owns-defined-ssr'])
  test(`<${name}>: its children stay its own, in the order written, and its setup read them`, async () => {
    const html = await served(name);
    assert.doesNotMatch(html, /<ins\b/, `no hidden element holds them: ${html}`);
    assert.doesNotMatch(html, /data-vm-light/, `the host states no light tree, since none was distributed: ${html}`);
    assert.doesNotMatch(html, /data-vm-unassigned/, html);
    assert.ok(html.startsWith(`<${name}>`), `the host's tag carries nothing of slots: ${html}`);
    assert.equal(html.split(CHILDREN).length, 2, `the children are there once, as written: ${html}`);
    assert.match(html, /<main>(<!--[^>]*-->)*2(<!--[^>]*-->)*<\/main>/, `setup counted both <b>, so they were there when it ran: ${html}`);
  });

test('CONTROL: without the declaration the same component has them in the hidden element, and its setup found none', async () => {
  const html = await served('owns-undeclared-ssr');
  assert.match(html, /^<owns-undeclared-ssr data-vm-light="1:[^"]*">/, `the host states its light tree: ${html}`);
  assert.ok(html.includes(`<ins hidden="" data-vm-unassigned="">${CHILDREN}</ins>`), `all three wait in the hidden element: ${html}`);
  assert.match(html, /<main>(<!--[^>]*-->)*0(<!--[^>]*-->)*<\/main>/, `held out before setup, which counted none: ${html}`);
});

test('CONTROL: a host with a <slot> is distributed as before', async () => {
  const html = await served('slot-card-ssr');
  assert.match(html, /^<slot-card-ssr data-vm-light="1:1\*3">/, `three light children in the default slot's range: ${html}`);
  assert.ok(html.includes(`<main><!--[-->${CHILDREN}<!--]--></main>`), `in the default slot, between its markers: ${html}`);
  assert.doesNotMatch(html, /<ins\b/, html);
});
