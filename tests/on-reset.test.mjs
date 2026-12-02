/** **`onReset()`**: after a form's reset, unless it was canceled, by whom and wherever. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { onReset } from '../packages/components-utils/src/on-reset.ts';

const place = () => {
  const { window } = new JSDOM('<form><input value="one"></form><form id="other"></form>');
  const form = window.document.querySelector('form');
  const input = form.firstElementChild;
  const seen = [];
  const release = onReset(input, () => input.form, () => seen.push(input.value));
  input.value = 'two';
  return { window, form, input, seen, release, task: () => new Promise((resolve) => window.setTimeout(resolve, 0)) };
};

test('it runs once the fields have their first values, and not for another form', async () => {
  const { window, form, seen, task } = place();
  window.document.querySelector('#other').reset();
  await task();
  assert.deepEqual(seen, []);
  form.reset();
  assert.deepEqual(seen, [], 'not at the event');
  await task();
  assert.deepEqual(seen, ['one']);
});

test('canceled on the form or as late as on the window, it does not run', async () => {
  for (const where of ['form', 'window']) {
    const { window, form, seen, task } = place();
    (where === 'form' ? form : window).addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form.reset();
    await task();
    assert.deepEqual(seen, [], where);
    form.reset();
    await task();
    assert.deepEqual(seen, ['one'], `CONTROL: ${where}`);
  }
});

test('a page that cancels, asks, and resets inside its own listener has reset', async () => {
  const { form, seen, task } = place();
  let asked = false;
  form.addEventListener('reset', (event) => {
    if (asked) return;
    asked = true;
    event.preventDefault();
    form.reset();
  });
  form.reset();
  await task();
  assert.deepEqual(seen, ['one']);
});

test('released, it runs no more, nor does the task that waited', async () => {
  const { form, seen, release, task } = place();
  form.reset();
  release();
  await task();
  form.reset();
  await task();
  assert.deepEqual(seen, []);
});
