/**
 * **<vera-input> where hydration is wired**, which cannot be undone, so it has a page of its own. The author's nodes beside the default input
 * are kept, and so are a server's input beside them and what was typed in it. Read after the flush and a microtask turn, before a paint.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { hydration } from '@verajs/renderer/hydration';
import '@vera-components/input';
import { ON } from './engine.js';

wire([renderer, hydration]);

const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
const PART = '<input data-vera-part="input" name="price">';
const mount = async (inside) => {
  const holder = document.createElement('div');
  holder.innerHTML = `<vera-input name="price">${inside}</vera-input>`;
  const host = holder.firstElementChild;
  const served = host.querySelector('input');
  if (served !== null) served.value = 'typed';
  document.body.append(holder);
  await settle();
  return { holder, host, served };
};

it("CONTROL: hydration is wired, so the server's default input alone keeps its node and what was typed", async () => {
  const { holder, host, served } = await mount(PART);
  expect([host.querySelectorAll('input').length, host.querySelector('input') === served, served.value], ON).to.deep.equal([1, true, 'typed']);
  holder.remove();
});

it("the author's nodes beside the default input are kept, and there is one input", async () => {
  const { holder, host } = await mount('<span>$</span>');
  expect([host.querySelector('span')?.textContent, host.querySelectorAll('input').length, host.querySelector('input')?.name], ON).to.deep.equal(['$', 1, 'price']);
  holder.remove();
});

it("a server's input beside the author's nodes keeps its node and what was typed", async () => {
  for (const inside of [`<span>$</span>${PART}`, `${PART}<span>$</span>`]) {
    const { holder, host, served } = await mount(inside);
    expect([host.querySelector('span')?.textContent, host.querySelectorAll('input').length, host.querySelector('input') === served, served.value], `${ON}: ${inside}`).to.deep.equal(['$', 1, true, 'typed']);
    holder.remove();
  }
});

it("an author's input that arrives later, before the server's or after it, is the one served, and the server's goes", async () => {
  for (const where of ['afterbegin', 'beforeend']) {
    const { holder, host, served } = await mount(`<span>$</span>${PART}`);
    expect(served.hasAttribute('data-vera-input'), `${ON}: CONTROL: the server's is served`).to.equal(true);
    host.insertAdjacentHTML(where, '<input name="theirs">');
    await settle();
    await settle();
    const all = [...host.querySelectorAll('input')];
    expect([all.map((each) => each.name), all[0].hasAttribute('data-vera-input')], `${ON}: ${where}`).to.deep.equal([['theirs'], true]);
    holder.remove();
  }
});

it("a page that clears the host while it is out gets the default input beside its own nodes when it comes back", async () => {
  const { holder, host } = await mount(`<span>$</span>${PART}`);
  host.remove();
  await settle();
  const span = document.createElement('span');
  span.textContent = 'again';
  host.replaceChildren(span);
  holder.append(host);
  await settle();
  expect([span.parentNode === host, [...host.querySelectorAll('input')].map((each) => each.name)], ON).to.deep.equal([true, ['price']]);
  holder.remove();
});

it("a server's input the host says nothing of (its page gives properties) keeps its attributes and what was typed, beside the author's nodes too", async () => {
  for (const nodes of ['', '<span>$</span>']) {
    const holder = document.createElement('div');
    holder.innerHTML = `<vera-input>${nodes}<input data-vera-part="input" name="e" type="email" value="a"></vera-input>`;
    const host = holder.firstElementChild;
    const served = host.querySelector('input');
    served.value = 'typed';
    document.body.append(holder);
    await settle();
    const read = () => [host.querySelectorAll('input').length, host.querySelector('input') === served, served.name, served.type, served.defaultValue, host.value];
    expect(read(), `${ON}: ${nodes}`).to.deep.equal([1, true, 'e', 'email', 'a', 'typed']);
    Object.assign(host, { name: 'e', type: 'email', value: 'a' });
    await settle();
    expect(read(), `${ON}: given again, ${nodes}`).to.deep.equal([1, true, 'e', 'email', 'a', 'typed']);
    Object.assign(host, { name: 'f', type: 'tel', value: 'b' });
    await settle();
    expect(read(), `${ON}: another, ${nodes}`).to.deep.equal([1, true, 'f', 'tel', 'a', 'b']);
    holder.remove();
  }
});
