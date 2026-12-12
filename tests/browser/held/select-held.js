/**
 * **A long select opened before its window has loaded**, for the `select-window-held*` files: the runner holds
 * `@vera-components/select/window` (`/wtr-hold-window`), so the open's first frames run on the element's own draw and the
 * window settles the open only when it arrives. The window loads once a page, so each held row is a file of its own.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '../../../packages/components/select/dist/development/vera-select.js';
import { ON } from '../engine.js';
import { frames, until } from '../until.js';

wire([renderer, styles]);

export const many = (count, groups = 0) =>
  Array.from({ length: count }, (_, i) => ({
    label: `Option ${i}`,
    value: `v${i}`,
    ...(groups > 0 ? { group: `Group ${Math.floor(i / (count / groups))}` } : {}),
  }));
const hold = (on) => fetch(`/wtr-hold-window?${on ? 'on' : 'off'}`);

/**
 * Holds the window, opens a 1,500-option select (`options`, `value`), waits for row `first` on the element's own draw, runs
 * `during(list, root)` (the reader's part), lets the window load and draw, and returns the list and the row lookup.
 */
export const openHeld = async ({ options, value, first, during, style }) => {
  await hold(true);
  const box = document.body.appendChild(document.createElement('div'));
  const sheet = style === undefined ? null : document.head.appendChild(document.createElement('style'));
  if (sheet !== null) sheet.textContent = style;
  try {
    const select = box.appendChild(document.createElement('vera-select'));
    select.options = options;
    if (value !== undefined) select.value = value;
    const root = select.shadowRoot;
    const row = (index) => root.querySelector(`[part="option"][data-index="${index}"]`);
    select.open();
    await until(() => row(first)?.checkVisibility() === true, `row ${first} on the element's own draw`, 4000);
    expect(root.querySelector('[part="gap"]') === null, `${ON}: CONTROL: the window is held (no gap drawn)`).to.equal(true);
    const list = root.querySelector('[part="list"]');
    const read = await during(list, root);
    await hold(false);
    await until(() => root.querySelector('[part="gap"]') !== null, 'the window drew', 4000);
    await frames(6);
    return { list, row, read, sheet, box };
  } catch (error) {
    sheet?.remove();
    box.remove();
    throw error;
  } finally {
    await hold(false);
  }
};

/** Whether `option` lies in the list's view, within a pixel. */
export const within = (list, option) => {
  const r = option.getBoundingClientRect();
  const l = list.getBoundingClientRect();
  return r.top >= l.top - 1 && r.bottom <= l.bottom + 1;
};
