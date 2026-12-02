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
