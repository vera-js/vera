/**
 * **Only a `<template>` has contents to enter** (2026-12-23). `@verajs/static` walks what the parser built, and asked every
 * element for `content`: a `<meta>`'s is a string, so any template with a `<meta>` threw, and a `<form>` answers with its
 * own control of that name, so a value in it was refused. A real browser's rows: jsdom's form does not answer the name.
 */
import { expect } from '@esm-bundle/chai';
import { define, html } from '@verajs/static';

const render = (tag, view) => {
  define(tag, () => view);
  const element = document.body.appendChild(document.createElement(tag));
  const drawn = element.innerHTML;
  element.remove();
  return drawn;
};

it('a form with a control named content renders the value in it (CONTROL: the form answers the name)', () => {
  const form = document.createElement('form');
  form.innerHTML = '<button name="content"></button>';
  expect(form.content === form.firstChild, 'CONTROL').to.equal(true);
  expect(render('x-static-form', () => html`<form><button name="content">${'kept'}</button></form>`)).to.equal('<form><button name="content">kept</button></form>');
});

it('a template with a meta renders', () => {
  expect(render('x-static-meta', () => html`<meta name="description" content="x"><p>${'kept'}</p>`)).to.equal('<meta name="description" content="x"><p>kept</p>');
});
