/**
 * `<vera-select>` against the built artifacts: both DOM modes, default and slotted markup, the
 * event contract, keyboard, form reset, and the pre-upgrade property dance. The renderer and
 * styles are wired the way an app wires them — this suite is also the first consumer of
 * @vera-components/select outside its own package.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

/**
 * **ARIA ids are scoped to the instance that wrote them** — a shadow root is its own id scope, but
 * a LIGHT host's ids land in the page document beside every other component's, so `<vera-select>`
 * prefixes each one. These read the RELATIONSHIP rather than the literal id, which is the actual
 * contract and does not care what the prefix is: the referenced element must exist, and be the
 * option the test means.
 */
const activeOption = (trigger, element) => {
  const id = trigger.getAttribute('aria-activedescendant');
  if (id === null) return null;
  const target = root(element).querySelector(`[id="${id}"]`);
  assert.ok(target, `aria-activedescendant="${id}" points at nothing inside the component`);
  return target;
};
const activeIndex = (trigger, element) => activeOption(trigger, element)?.getAttribute('data-index') ?? null;

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
for (const key of [
  'window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element',
  'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent',
  'KeyboardEvent', 'FormData', 'MutationObserver',
]) {
  globalThis[key] = dom.window[key];
}

const { wire } = await load('core');
const { renderer } = await load('renderer');
const { styles } = await load('styles');
wire([renderer, styles]);

/**
 * Pre-upgrade assignment happens before the definition loads, so the element is created — and its
 * `options` set — before `@vera-components/select` is imported. The dance in connectedCallback must re-route it.
 */
const early = dom.window.document.createElement('vera-select');
early.options = [{ label: 'Early', value: 'e' }];

await load('vera-components/select');
const frame = () => new Promise((resolve) => dom.window.requestAnimationFrame(resolve));

const OPTIONS = [
  { label: 'Alpha', value: 'a' },
  { label: 'Beta', value: 'b' },
  { label: 'Gamma', value: 'g', disabled: true },
];

const mount = async (setup = (element) => element) => {
  const element = dom.window.document.createElement('vera-select');
  setup(element);
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  return element;
};

const root = (element) => element.shadowRoot ?? element;
const part = (element, name) => root(element).querySelector(`[part="${name}"]`);

test('a property assigned before upgrade survives the dance', async () => {
  dom.window.document.body.append(early);
  await frame();
  assert.deepEqual(early.options.map((o) => o.value), ['e'], 'the pre-upgrade own property reached the store');
  assert.match(root(early).querySelector('[part="option"]').textContent, /Early/);
  early.remove();
});

test('shadow by default: parts render, the menu opens on click, a pick commits and closes', async () => {
  const element = await mount();
  assert.ok(element.shadowRoot, 'shadow root attached');
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed');

  const events = [];
  element.addEventListener('change', (event) => events.push(event.detail.value));

  part(element, 'trigger').click();
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'open');
  assert.equal(part(element, 'trigger').getAttribute('aria-expanded'), 'true');

  root(element).querySelectorAll('[part="option"]')[1].click();
  await frame();
  assert.deepEqual(events, ['b'], 'the detail carries the mode-shaped string value');
  assert.equal(element.value, 'b', 'single mode: value is a string');
  assert.deepEqual(element.selectedOptions.map((o) => o.label), ['Beta'], 'selectedOptions carries the objects');
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'single mode closes');
  assert.match(part(element, 'value').textContent, /Beta/);
});

/**
 * The pills are rows drawn from a store array, so without keys an app that wires no `lists` is warned at each multi select,
 * and taking one pill out moves focus on a later one to its neighbor.
 */
test('multi: the pills are keyed by value: with the middle one gone the last keeps its nodes and its focus, and nothing is said', async () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    const element = await mount((el) => el.setAttribute('multi', ''));
    element.value = ['a', 'b', 'g'];
    await frame();
    const removes = () => [...root(element).querySelectorAll('[part="pill-remove"]')];
    assert.deepEqual(removes().map((button) => button.getAttribute('aria-label')), ['Remove Alpha', 'Remove Beta', 'Remove Gamma'], 'CONTROL: three pills');
    const last = removes()[2];
    last.focus();
    assert.equal(root(element).activeElement, last, 'CONTROL: it has the focus');
    element.value = ['a', 'g'];
    await frame();
    assert.equal(removes().length, 2);
    assert.equal(removes()[1], last, 'the same node');
    assert.equal(last.getAttribute('aria-label'), 'Remove Gamma');
    assert.equal(root(element).activeElement, last, 'and it still has the focus');
    assert.deepEqual(said.filter((line) => line.includes('lists-unwired')), []);
    element.remove();
  } finally {
    console.warn = warn;
  }
});

test('sizing="options": the value carries its longest labels and the placeholder, and follows the options (CONTROL: without it, nothing)', async () => {
  const lines = (element) => part(element, 'value').getAttribute('data-longest')?.split('\n');
  const of = (...labels) => labels.map((label) => ({ label, value: label }));
  for (const light of [false, true]) {
    const element = await mount((el) => el.toggleAttribute('light', light));
    assert.equal(lines(element), undefined, 'CONTROL');
    element.sizing = 'options';
    await frame();
    assert.equal(element.getAttribute('sizing'), 'options');
    assert.deepEqual(lines(element), ['Alpha', 'Gamma', 'Beta', 'Select…']);
    element.options = of('a', 'four', 'sixsix', 'to', 'eighteen', 'three');
    element.placeholder = 'Pick';
    await frame();
    assert.deepEqual(lines(element), ['eighteen', 'sixsix', 'three', 'Pick']);
    element.multi = true;
    await frame();
    assert.equal(lines(element), undefined, 'multi');
    element.multi = false;
    /** A page's own objects: with no label, and with a number for one. */
    element.options = [{ value: 'x' }, { value: 'y', label: 12 }, { value: 'z', label: 'zed' }];
    await frame();
    assert.deepEqual(lines(element), ['zed', '12', '', 'Pick']);
    element.clearable = true;
    await frame();
    assert.equal(part(element, 'clear').style.visibility, 'hidden', 'its place is kept');
    element.value = 'z';
    await frame();
    assert.equal(part(element, 'clear').style.visibility, '', 'CONTROL: something to clear');
    element.clearable = false;
    element.options = [];
    await frame();
    assert.deepEqual(lines(element), ['', 'Pick']);
    for (const other of ['content', null]) {
      element.sizing = other;
      await frame();
      assert.equal(lines(element), undefined, String(other));
    }
    assert.equal(element.hasAttribute('sizing'), false);
    element.remove();
  }
});

test('multi: stays open, toggles, marks aria-selected', async () => {
  const element = await mount((el) => el.setAttribute('multi', ''));
  part(element, 'trigger').click();
  await frame();
  const options = () => root(element).querySelectorAll('[part="option"]');
  options()[0].click();
  await frame();
  options()[1].click();
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'open', 'multi stays open');
  assert.deepEqual(element.value, ['a', 'b'], 'multi: value is a string array');
  assert.equal(options()[0].getAttribute('aria-selected'), 'true');
  options()[0].click();
  await frame();
  assert.deepEqual(element.value, ['b'], 'toggled off');

  /** Pills: the multi value renders chips with real remove buttons — legal now that the trigger
   *  is a div (interactive-inside-button was why v1 cut them). */
  const pills = () => root(element).querySelectorAll('[part="pill"]');
  assert.equal(pills().length, 1);
  assert.match(pills()[0].textContent, /Beta/);
  pills()[0].querySelector('[part="pill-remove"]').click();
  await frame();
  assert.deepEqual(element.value, [], 'the chip’s remove button unpicks');
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'open', 'and does not toggle the menu');

  options()[0].click();
  await frame();
  options()[1].click();
  await frame();
  part(element, 'trigger').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
  await frame();
  assert.deepEqual(element.value, ['a'], 'Backspace on the trigger removes the most recent pill');
  element.remove();
});

test('keyboard: ArrowDown opens from the trigger; arrows skip disabled; Enter picks; Escape closes', async () => {
  const element = await mount();
  const trigger = part(element, 'trigger');
  trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'open');

  const menu = part(element, 'menu');
  menu.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await frame();
  const active = root(element).querySelector('[part="option"][data-active]');
  assert.match(active.textContent, /Beta/, 'stepped past Alpha; Gamma is disabled so next is Beta');

  menu.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await frame();
  assert.equal(element.value, 'b');

  trigger.click();
  await frame();
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }));
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'Escape dismisses');
  element.remove();
});

test('search filters the listbox and the empty message reports a barren query', async () => {
  const element = await mount((el) => el.setAttribute('searchable', ''));
  part(element, 'trigger').click();
  await frame();
  const search = part(element, 'search');
  search.value = 'zzz';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.equal(root(element).querySelectorAll('[part="option"]').length, 0);
  assert.equal(part(element, 'empty').getAttribute('data-state'), 'visible');
  element.remove();
});

test('light attribute: same markup, no shadow root, parts addressable by plain selector', async () => {
  const element = await mount((el) => el.setAttribute('light', ''));
  assert.equal(element.shadowRoot, null);
  assert.ok(element.querySelector('[part="trigger"]'), 'parts live in the light DOM');
  element.querySelector('[part="trigger"]').click();
  await frame();
  assert.equal(element.querySelector('[part="menu"]').getAttribute('data-state'), 'open');
  element.remove();
});

test('a slotted trigger is wired like our own: role, state stamps, and the same handlers', async () => {
  const element = dom.window.document.createElement('vera-select');
  const trigger = dom.window.document.createElement('button');
  trigger.slot = 'trigger';
  trigger.textContent = 'Custom';
  element.append(trigger);
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  element.value = 'a';
  await frame();
  await frame();

  assert.equal(trigger.getAttribute('role'), 'combobox');
  assert.equal(trigger.getAttribute('data-state'), 'closed');
  trigger.click();
  await frame();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'the user’s node drives the controller');
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'open');
  element.remove();
});

test('the accessible name lands on the trigger — the wp-omni year-long regression, pinned', async () => {
  const element = await mount((el) => el.setAttribute('aria-label', 'Flavor'));
  assert.equal(part(element, 'trigger').getAttribute('aria-label'), 'Flavor', 'reflected through the boundary');
  element.setAttribute('aria-label', 'Taste');
  await frame();
  assert.equal(part(element, 'trigger').getAttribute('aria-label'), 'Taste', 'and it stays live');
  element.remove();

  const unnamed = await mount();
  const label = part(unnamed, 'trigger').getAttribute('aria-label');
  assert.ok(label === null || label === '', `no name means no attribute — got ${JSON.stringify(label)}`);
  unnamed.remove();
});

test('search is opt-in: absent by default, there with searchable, implied by creatable and remote', async () => {
  const plain = await mount();
  assert.equal(part(plain, 'search'), null, 'a plain select has no search line');
  plain.remove();
  for (const attribute of ['searchable', 'creatable', 'remote']) {
    const element = await mount((el) => el.setAttribute(attribute, ''));
    assert.equal(part(element, 'search').localName, 'input', `${attribute} brings the search line`);
    element.remove();
  }
});

test('a light select puts no input in the page\'s form, before searchable comes and once it is gone (CONTROL: with it, one), and the search filters', async () => {
  const form = dom.window.document.createElement('form');
  form.innerHTML = '<vera-select light name="tone"><option value="a">Alpha</option><option value="b">Beta</option></vera-select><input name="title">';
  dom.window.document.body.append(form);
  await frame();
  const element = form.firstElementChild;
  const first = () => form.querySelector('input').getAttribute('name') ?? 'ours';
  assert.equal(first(), 'title');
  element.setAttribute('searchable', '');
  await frame();
  assert.equal(first(), 'ours', 'CONTROL');
  part(element, 'trigger').click();
  await frame();
  await frame();
  const search = part(element, 'search');
  assert.equal(dom.window.document.activeElement, search, 'it takes the focus as the list opens');
  search.value = 'bet';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.deepEqual([...element.querySelectorAll('[part="option"]')].map((row) => row.textContent.trim()), ['Beta']);
  element.close();
  element.removeAttribute('searchable');
  await frame();
  assert.equal(first(), 'title');
  part(element, 'trigger').click();
  await frame();
  assert.equal(element.querySelectorAll('[part="option"]').length, 2, 'and it opens as a plain one');
  form.remove();
});

test('a change listener that takes the select out of the page, alone or with what is around it: chosen, closed, and no error (CONTROL: an error in a listener is heard)', async () => {
  const doc = dom.window.document;
  const errors = [];
  const onError = (event) => {
    event.preventDefault();
    errors.push(event.error?.message ?? event.message);
  };
  dom.window.addEventListener('error', onError);
  for (const light of [false, true])
    for (const gone of ['the select', 'a link around it', "an app's host"]) {
      const holder = doc.body.appendChild(doc.createElement(gone === 'a link around it' ? 'a' : 'div'));
      const inside = gone === "an app's host" ? holder.attachShadow({ mode: 'open' }) : holder;
      const element = doc.createElement('vera-select');
      if (light) element.setAttribute('light', '');
      inside.append(element);
      element.options = OPTIONS;
      await frame();
      part(element, 'trigger').focus();
      part(element, 'trigger').click();
      await frame();
      element.addEventListener('change', () => (gone === 'the select' ? element : holder).remove());
      root(element).querySelectorAll('[part="option"]')[1].click();
      await frame();
      /** jsdom answers null, where an engine answers the body, once what is around a shadow root with the focus in it is gone. */
      assert.deepEqual([element.value, doc.activeElement ?? doc.body, errors], ['b', doc.body, []], `${light ? 'light' : 'shadow'}, ${gone}`);
      holder.remove();
    }
  const element = await mount();
  element.addEventListener('change', () => {
    throw new Error('heard');
  });
  part(element, 'trigger').click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[1].click();
  assert.deepEqual(errors, ['heard'], 'CONTROL');
  element.remove();
  dom.window.removeEventListener('error', onError);
});

for (const light of [false, true])
  for (const by of ['a press', 'Enter'])
    test(`a choice gives the focus back to the trigger, and not where a change listener has moved it: ${light ? 'light' : 'shadow'}, by ${by}, in the page and in an app's shadow root`, async () => {
      const doc = dom.window.document;
      for (const inApp of [false, true]) {
        const holder = doc.body.appendChild(doc.createElement('div'));
        const inside = inApp ? holder.attachShadow({ mode: 'open' }) : holder;
        const element = doc.createElement('vera-select');
        if (light) element.setAttribute('light', '');
        const next = doc.createElement('input');
        const outer = doc.body.appendChild(doc.createElement('input'));
        inside.append(element, next);
        element.options = [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }];
        await frame();
        const at = () => {
          let node = doc.activeElement;
          while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
          return node === next ? 'next' : node === outer ? 'outer' : (node?.getAttribute('part') ?? node?.localName);
        };
        const choose = async (index) => {
          part(element, 'trigger').focus();
          part(element, 'trigger').click();
          await frame();
          if (by === 'a press') {
            part(element, 'list').focus();
            root(element).querySelectorAll('[part="option"]')[index].click();
          } else {
            const key = (name) => part(element, 'trigger').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, composed: true, cancelable: true }));
            key(index === 0 ? 'Home' : 'End');
            key('Enter');
          }
          await frame();
        };
        await choose(0);
        assert.deepEqual([element.value, at()], ['a', 'trigger'], 'CONTROL: nobody moved it');
        for (const [to, name] of [[next, 'next'], [outer, 'outer']]) {
          element.addEventListener('change', () => to.focus(), { once: true });
          const index = element.value === 'a' ? 1 : 0;
          await choose(index);
          assert.deepEqual([element.value, at()], [index === 0 ? 'a' : 'b', name]);
        }
        holder.remove();
        outer.remove();
      }
    });

test('search-placeholder and empty-message are the consumer’s words', async () => {
  const element = await mount((el) => {
    el.setAttribute('searchable', '');
    el.setAttribute('search-placeholder', 'Find a flavor…');
    el.setAttribute('empty-message', 'Nothing scooped');
  });
  assert.equal(part(element, 'search').getAttribute('placeholder'), 'Find a flavor…');
  assert.equal(part(element, 'search').getAttribute('aria-label'), 'Find a flavor…');
  part(element, 'trigger').click();
  await frame();
  const search = part(element, 'search');
  search.value = 'zzz';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.match(part(element, 'empty').textContent, /Nothing scooped/);
  element.remove();
});

test('creatable offers exactly the missing label; the create event is cancelable and shapes the option', async () => {
  const element = await mount((el) => el.setAttribute('creatable', ''));
  part(element, 'trigger').click();
  await frame();
  const search = part(element, 'search');
  const type = async (text) => {
    search.value = text;
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    await frame();
  };

  await type('Alpha');
  assert.equal(root(element).querySelector('[data-create]'), null, 'an existing label offers no create row');
  await type('Mint');
  const row = root(element).querySelector('[data-create]');
  assert.match(row.textContent, /Create “Mint”/);

  const created = [];
  element.addEventListener('create', (event) => {
    created.push(event.detail.label);
    event.detail.option.value = 'mint-id'; // the host shapes the option
  });
  row.click();
  await frame();
  assert.deepEqual(created, ['Mint']);
  assert.equal(element.value, 'mint-id', 'the shaped option was picked');
  assert.ok(element.options.some((o) => o.value === 'mint-id'), 'and joined the options');

  /** A canceled create leaves everything untouched. */
  part(element, 'trigger').click();
  await frame();
  await type('Fig');
  element.addEventListener('create', (event) => event.preventDefault(), { once: true });
  root(element).querySelector('[data-create]').click();
  await frame();
  assert.ok(!element.options.some((o) => o.label === 'Fig'), 'preventDefault claimed the creation');
  element.remove();
});

test('remote mode: no client filtering, a debounced filter event, loading and overflow surfaces', async () => {
  const element = await mount((el) => {
    el.setAttribute('remote', '');
    el.setAttribute('debounce', '10');
    el.setAttribute('overflow-message', '40 more on the server');
  });
  const queries = [];
  element.addEventListener('filter', (event) => queries.push(event.detail.query));

  part(element, 'trigger').click();
  await frame();
  const search = part(element, 'search');
  const type = (text) => {
    search.value = text;
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  };
  type('z');
  type('zz');
  type('zzz'); // three edits inside one debounce window
  assert.equal(queries.length, 0, 'not yet — debounced');
  await frame();
  assert.equal(root(element).querySelectorAll('[part="option"]').length, 3, 'remote mode never client-filters');
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.deepEqual(queries, ['zzz'], 'three edits, one event, the last query');

  assert.match(part(element, 'overflow').textContent, /40 more on the server/);
  assert.equal(part(element, 'overflow').getAttribute('data-state'), 'visible');

  element.options = [];
  element.setAttribute('loading', '');
  await frame();
  assert.match(part(element, 'empty').textContent, /Loading…/);
  element.remove();
});

test('without a search line the trigger drives the open menu: arrows, Home/End, Enter, activedescendant', async () => {
  const element = await mount();
  const trigger = part(element, 'trigger');
  const key = (name) => {
    trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true }));
    return frame();
  };
  await key('ArrowDown'); // opens
  assert.equal(activeIndex(trigger, element), '0');
  await key('End');
  /** Gamma (index 2) is last but DISABLED — the disabled-highlight invariant holds at every
   *  door now, so End lands on the last enabled row. (The old positional End was the one door
   *  that could tint a row Enter refused.) */
  assert.equal(activeIndex(trigger, element), '1');
  await key('Home');
  await key('ArrowDown');
  assert.equal(activeIndex(trigger, element), '1');
  await key('Enter');
  assert.equal(element.value, 'b');
  assert.equal(trigger.getAttribute('aria-activedescendant'), null, 'closed means no active descendant');
  element.remove();
});

test('icons are aria-hidden by contract, descriptions announce, groups are real groups', async () => {
  const element = await mount();
  element.options = [
    { label: 'Vanilla', value: 'v', group: 'Classics', iconBefore: '🍦', description: 'the safe pick' },
    { label: 'Chocolate', value: 'c', group: 'Classics' },
    { label: 'Matcha', value: 'm', group: 'Modern', iconAfter: '🍵' },
    { label: 'Plain', value: 'p' },
  ];
  await frame();
  part(element, 'trigger').click();
  await frame();

  const icons = root(element).querySelectorAll('[part="option-icon"]');
  assert.equal(icons.length, 2);
  for (const icon of icons) assert.equal(icon.getAttribute('aria-hidden'), 'true', 'decorative by contract');
  assert.equal(icons[0].textContent.trim(), '🍦', 'a plain string renders as text — data cannot inject');

  const described = root(element).querySelector('[part="option"]');
  assert.match(described.textContent, /the safe pick/, 'the description is inside the option, so it announces');

  const groups = [...root(element).querySelectorAll('[part="group"]')];
  assert.deepEqual(groups.map((group) => group.getAttribute('aria-label')), ['Classics', 'Modern']);
  assert.equal(groups[0].getAttribute('role'), 'group');
  assert.equal(groups[0].querySelectorAll('[part="option"]').length, 2, 'consecutive same-group rows cluster');
  assert.equal(groups[0].querySelector('[part="group-label"]').getAttribute('aria-hidden'), 'true');

  /** Grouping must not disturb the flat keyboard identity. (Two presses: a CLICK-opened menu
   *  starts with no active row — the phantom-hover fix — so the first ArrowDown lands on 0.) */
  const trigger = part(element, 'trigger');
  trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await frame();
  assert.equal(activeIndex(trigger, element), '1', 'indexes stay flat across groups');
  element.remove();
});

test('typeahead: typing on the trigger opens and jumps, cycles on repeat, skips disabled', async () => {
  const element = await mount(); // Alpha, Beta, Gamma(disabled)
  const trigger = part(element, 'trigger');
  const type = (key) => {
    trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true }));
    return frame();
  };
  await type('b');
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'open', 'typing opens');
  assert.equal(activeIndex(trigger, element), '1', 'and lands on Beta');
  await type('g');
  assert.equal(activeIndex(trigger, element), '1', 'disabled Gamma is never landed on');
  element.remove();
});

test('the result count takes the plural form the language asks (CONTROL: the other form)', async () => {
  const element = await mount((el) => {
    el.setAttribute('searchable', '');
    el.setAttribute('results-message', '{count} flavors on offer');
    el.setAttribute('results-message-one', 'just {count} flavor');
  });
  part(element, 'trigger').click();
  await frame();
  assert.equal(part(element, 'status').textContent.trim(), '3 flavors on offer', 'CONTROL');
  const search = part(element, 'search');
  search.value = 'alp';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.equal(part(element, 'status').textContent.trim(), 'just 1 flavor');
  element.remove();
});

test('a debounce that is no whole number waits the default and says so in development (CONTROL: a whole one is taken)', async () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(String(args[0]));
  try {
    for (const [debounce, wait] of [['abc', 250], ['-5', 250], ['30', 30]]) {
      const element = await mount((el) => {
        el.setAttribute('remote', '');
        el.setAttribute('debounce', debounce);
      });
      const queries = [];
      element.addEventListener('filter', (event) => queries.push(event.detail.query));
      part(element, 'trigger').click();
      await frame();
      const search = part(element, 'search');
      for (const text of ['y', 'z']) {
        search.value = text;
        search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
      }
      await new Promise((resolve) => setTimeout(resolve, wait - 20));
      const early = queries.length;
      await new Promise((resolve) => setTimeout(resolve, 60));
      assert.deepEqual([early, queries.length], [0, 1], debounce);
      element.remove();
    }
  } finally {
    console.warn = warn;
  }
  const lines = said.filter((line) => line.includes('select-bad-debounce'));
  /** One for each bad element, not one for each key. */
  assert.equal(lines.length, process.env.VERA_DIST === 'production' ? 0 : 2, said.join(' | '));
});

test('the status line announces result counts in the consumer’s words, and loading', async () => {
  const element = await mount((el) => {
    el.setAttribute('searchable', '');
    el.setAttribute('results-message', '{count} flavors on offer');
  });
  assert.equal(part(element, 'status').getAttribute('role'), 'status');
  assert.equal(part(element, 'status').textContent.trim(), '', 'silent while closed');
  part(element, 'trigger').click();
  await frame();
  assert.equal(part(element, 'status').textContent.trim(), '3 flavors on offer');
  const search = part(element, 'search');
  search.value = 'alp';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.equal(part(element, 'status').textContent.trim(), '1 flavors on offer');
  element.setAttribute('loading', '');
  await frame();
  assert.equal(part(element, 'status').textContent.trim(), 'Loading…');
  element.remove();
});

test('required reflects aria-required on the trigger', async () => {
  const element = await mount((el) => el.setAttribute('required', ''));
  assert.equal(part(element, 'trigger').getAttribute('aria-required'), 'true');
  element.removeAttribute('required');
  await frame();
  const after = part(element, 'trigger').getAttribute('aria-required');
  assert.ok(after === null || after === '', 'and releases it');
  element.remove();
});

test('HTML-authored options: option/optgroup parse, selected seeds value AND reset-to-defaults', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.innerHTML = `
    <optgroup label="Classics">
      <option value="vanilla" selected>Vanilla</option>
      <option value="chocolate" data-description="the safe pick">Chocolate</option>
    </optgroup>
    <option disabled>Durian</option>
  `;
  dom.window.document.body.append(element);
  await frame();

  assert.deepEqual(
    element.options.map((o) => [o.value, o.label, o.group ?? null, o.disabled ?? false]),
    [
      ['vanilla', 'Vanilla', 'Classics', false],
      ['chocolate', 'Chocolate', 'Classics', false],
      ['Durian', 'Durian', null, true],
    ],
    'a value-less option falls back to its text; optgroup label becomes the group'
  );
  assert.equal(element.options[1].description, 'the safe pick');
  assert.equal(element.value, 'vanilla', 'selected seeded the value');

  part(element, 'trigger').click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[1].click();
  await frame();
  assert.equal(element.value, 'chocolate');
  element.formResetCallback();
  assert.equal(element.value, 'vanilla', 'reset restores DEFAULTS, not emptiness');
  element.remove();
});

test('vera-option: rich rows — icon cloned in (light DOM untouched), description, label, value fallback', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.innerHTML = `
    <vera-option value="pistachio">
      <!-- decorative note that must never reach the label -->
      <svg slot="icon" data-mark="nut"></svg>
      Pistachio
      <span slot="description">polarizing, correctly</span>
    </vera-option>
  `;
  dom.window.document.body.append(element);
  await frame();
  part(element, 'trigger').click();
  await frame();

  const [option] = element.options;
  assert.equal(option.value, 'pistachio');
  assert.equal(option.label, 'Pistachio', 'label is the unslotted text, trimmed');
  // and a comment child is not content (its textContent is its data — it polluted the label once)
  assert.equal(option.description, 'polarizing, correctly');

  const icon = root(element).querySelector('[part="option-icon"]');
  assert.equal(icon.getAttribute('aria-hidden'), 'true');
  assert.ok(icon.querySelector('svg[data-mark="nut"]'), 'the authored svg reached the row');
  assert.ok(element.querySelector('vera-option svg[data-mark="nut"]'), 'as a CLONE — the source markup keeps its node');
  assert.match(root(element).querySelector('[part="option"]').textContent, /polarizing/);
  element.remove();
});

test('vera-option: a slotted child from ANOTHER realm (an iframe, a popped-out window) is read by its slot, not as label text', async () => {
  /** A second JSDOM is a second realm: its nodes are instances of ITS Element, never of this page's global one. */
  const other = new JSDOM('<!doctype html><body></body>').window.document;
  const element = dom.window.document.createElement('vera-select');
  element.innerHTML = '<vera-option value="pistachio">Pistachio</vera-option>';
  const foreign = other.createElement('span');
  foreign.setAttribute('slot', 'description');
  foreign.textContent = 'polarizing, correctly';
  element.querySelector('vera-option').append(foreign);
  assert.equal(foreign instanceof dom.window.Element, false, 'CONTROL: the child really is from another realm');
  dom.window.document.body.append(element);
  await frame();
  const [option] = element.options;
  assert.equal(option.label, 'Pistachio', 'the description is not pasted into the label');
  assert.equal(option.description, 'polarizing, correctly');
  element.remove();
});

test("vera-option: an icon from another realm renders in the select's own document, as a clone", async () => {
  /**
   * Another realm (a second JSDOM). Another DOCUMENT of this realm is no case: appending its node to the option adopts
   * it into the option's document before select ever parses it. An adopted node keeps its realm's prototype, which is
   * what parse-options' structural slot test exists for, so the realm is the case to pin.
   */
  const realm = new JSDOM('<!doctype html><body></body>').window.document;
  const element = dom.window.document.createElement('vera-select');
  element.innerHTML = '<vera-option value="pistachio">Pistachio</vera-option>';
  const icon = realm.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('slot', 'icon');
  icon.setAttribute('data-mark', 'nut');
  const description = realm.createElement('span');
  description.setAttribute('slot', 'description');
  description.textContent = 'polarizing, correctly';
  element.querySelector('vera-option').append(icon, description);
  assert.equal(icon instanceof dom.window.Element, false, 'CONTROL: the icon really is from another realm, adopted');
  dom.window.document.body.append(element);
  await frame();
  part(element, 'trigger').click();
  await frame();
  const [option] = element.options;
  assert.equal(option.label, 'Pistachio', 'neither foreign child is label text');
  assert.equal(option.description, 'polarizing, correctly');
  const row = root(element).querySelector('[part="option-icon"] svg[data-mark="nut"]');
  assert.ok(row, 'the foreign icon reached the row');
  assert.equal(row.ownerDocument, dom.window.document, "the rendered clone belongs to the select's document");
  assert.ok(element.querySelector('vera-option svg[data-mark="nut"]'), 'as a clone: the source keeps its node');
  element.remove();
});

test('precedence: HTML seeds, property wins — and permanently retires the markup as source', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.innerHTML = '<option value="from-html">From HTML</option>';
  dom.window.document.body.append(element);
  await frame();
  assert.deepEqual(element.options.map((o) => o.value), ['from-html']);

  element.options = OPTIONS;
  await frame();
  assert.deepEqual(element.options.map((o) => o.value), ['a', 'b', 'g'], 'the property replaced the markup');

  element.insertAdjacentHTML('beforeend', '<option value="late">Late</option>');
  await frame();
  await frame();
  assert.deepEqual(element.options.map((o) => o.value), ['a', 'b', 'g'], 'markup mutations no longer apply');
  element.remove();
});

test('markup stays live in shadow mode: added options appear, selected edits move the defaults', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('multi', ''); // plural defaults are a multi concern; single truncates to one
  element.innerHTML = '<option value="one" selected>One</option>';
  dom.window.document.body.append(element);
  await frame();

  element.insertAdjacentHTML('beforeend', '<option value="two">Two</option>');
  await frame();
  await frame();
  assert.deepEqual(element.options.map((o) => o.value), ['one', 'two'], 'the observer saw the new option');

  element.querySelector('option[value="two"]').setAttribute('selected', '');
  await frame();
  await frame();
  element.formResetCallback();
  assert.deepEqual(element.selectedOptions.map((o) => o.value), ['one', 'two'], 'defaults track the markup');
  element.remove();
});

test('light mode: children seed the options and are consumed by the first render — one-shot, documented', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('light', '');
  element.innerHTML = '<option value="lit">Lit</option>';
  dom.window.document.body.append(element);
  await frame();
  assert.deepEqual(element.options.map((o) => o.value), ['lit'], 'parsed before render consumed them');
  assert.equal(element.querySelector('option'), null, 'the light render owns the subtree now');
  element.remove();
});

test('the value model: strings in, mode-shaped out, objects accepted, null clears', async () => {
  const element = await mount();
  element.value = 'b';
  await frame();
  assert.equal(element.value, 'b');
  assert.match(part(element, 'value').textContent, /Beta/, 'a bare string found its option and label');

  element.value = null;
  assert.equal(element.value, '', 'null clears to the empty string');

  element.value = OPTIONS[1]; // a full option still works — it adopts its own label
  assert.equal(element.value, 'b');

  element.setAttribute('multi', '');
  await frame();
  element.value = ['a', 'b'];
  assert.deepEqual(element.value, ['a', 'b'], 'multi takes and returns string arrays');
  element.value = ['a', 'a', 'b'];
  assert.deepEqual(element.value, ['a', 'b'], 'duplicate entries collapse — selection identity is the value');
  element.removeAttribute('multi'); // the mode change itself is a door (found by the chaos fuzz)
  await frame();
  assert.equal(element.value, 'a', 'toggling multi off truncates a plural selection to one');
  element.remove();
});

test('the value attribute seeds single-mode initial value and doubles as the reset default', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('value', 'b');
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  /** Attribute read at connect; options arrived just after — the pending resolution covers it. */
  const fresh = dom.window.document.createElement('vera-select');
  fresh.options = OPTIONS;
  fresh.setAttribute('value', 'b');
  dom.window.document.body.append(fresh);
  await frame();
  assert.equal(fresh.value, 'b', 'the attribute seeded the value');
  fresh.value = 'a';
  fresh.formResetCallback();
  assert.equal(fresh.value, 'b', 'and doubles as the reset default');
  element.remove();
  fresh.remove();
});

test('selectedOptions is the label cache: a remote refilter cannot orphan the chosen label', async () => {
  const element = await mount((el) => el.setAttribute('remote', ''));
  part(element, 'trigger').click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[1].click(); // Beta
  await frame();
  element.options = [{ label: 'Zeta', value: 'z' }]; // the "server" refiltered Beta away
  await frame();
  assert.equal(element.value, 'b', 'the selection identity survives');
  assert.deepEqual(element.selectedOptions.map((o) => o.label), ['Beta'], 'and so does its label');
  assert.match(part(element, 'value').textContent, /Beta/);
  element.remove();
});

test('a slotted search input is wired like our own: filtering, keyboard, combobox aria', async () => {
  const element = dom.window.document.createElement('vera-select');
  const search = dom.window.document.createElement('input');
  search.slot = 'search';
  element.append(search);
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  await frame();

  assert.match(search.getAttribute('aria-controls'), /-listbox$/, 'scoped to this instance');
  assert.ok(root(element).querySelector(`[id="${search.getAttribute('aria-controls')}"][role="listbox"]`),
    'and it points at this component\'s own listbox');
  assert.equal(search.getAttribute('aria-autocomplete'), 'list');

  part(element, 'trigger').click();
  await frame();
  search.value = 'bet';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.equal(root(element).querySelectorAll('[part="option"]').length, 1, 'the slotted input filters');
  search.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await frame();
  assert.equal(element.value, 'b', 'and its Enter picks through the same keyboard model');
  element.remove();
});

test('a slotted empty message replaces ours', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('searchable', '');
  const empty = dom.window.document.createElement('p');
  empty.slot = 'empty';
  empty.textContent = 'The void stares back';
  element.append(empty);
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  part(element, 'trigger').click();
  await frame();
  const search = part(element, 'search');
  search.value = 'zzz';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  /** Fallback content stays in the shadow tree either way — assignment is what displaces it. */
  const slot = root(element).querySelector('slot[name="empty"]');
  assert.equal(slot.assignedElements().length, 1, 'the page’s message is assigned in place of ours');
  assert.match(slot.assignedElements()[0].textContent, /void/);
  element.remove();
});

test('the keyboard highlight tracks the OPTION, not its index, across a remote refresh', async () => {
  const element = await mount((el) => el.setAttribute('remote', ''));
  const trigger = part(element, 'trigger');
  trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await frame();
  trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await frame();
  assert.equal(activeIndex(trigger, element), '1', 'Beta is highlighted');

  element.options = [OPTIONS[1], OPTIONS[0]]; // the "server" reordered — Beta is index 0 now
  await frame();
  assert.equal(activeIndex(trigger, element), '0', 'the highlight followed Beta');
  assert.match(root(element).querySelector('[data-active]').textContent, /Beta/);

  element.options = [OPTIONS[0]]; // Beta vanished entirely
  await frame();
  assert.equal(activeIndex(trigger, element), '0', 'a vanished option lands the highlight at the top');
  element.remove();
});

test('AUDIT P1 — reconnection: live state survives a DOM move; nothing re-seeds, nothing leaks', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('value', 'x');
  dom.window.document.body.append(element);
  element.options = [{ label: 'X', value: 'x' }, { label: 'Y', value: 'y' }];
  await frame();
  element.options = [{ label: 'Two', value: '2' }]; // live replacement
  element.value = '2';

  element.remove();
  dom.window.document.body.append(element); // the move
  await frame();
  assert.deepEqual(element.options.map((o) => o.value), ['2'], 'options survive — reconnect must not re-seed');
  assert.equal(element.value, '2', 'the live selection survives — the value attribute must not re-apply');

  /** Removed while open, after a reconnect: the dismissal listeners must go with it. */
  element.open();
  await frame();
  const toggled = [];
  element.addEventListener('toggle', () => toggled.push(1));
  element.remove();
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(toggled.length, 0, 'a detached element hears nothing from document — no leaked listener');
});

test('AUDIT P1 — disabling while open closes the menu, through both the attribute and the form path', async () => {
  const element = await mount();
  element.open();
  await frame();
  element.setAttribute('disabled', '');
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'attribute path');
  element.removeAttribute('disabled');
  await frame();
  element.open();
  await frame();
  element.formDisabledCallback(true); // a fieldset disabling
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'form path');
  element.formDisabledCallback(false);
  element.remove();
});

test('AUDIT P1 — the value getter answers correctly before connect', () => {
  const element = dom.window.document.createElement('vera-select');
  element.options = [{ label: 'B', value: 'b' }];
  element.value = 'b';
  assert.equal(element.value, 'b', 'pending resolves through the same path as selectedOptions');
  assert.deepEqual(element.selectedOptions.map((o) => o.label), ['B']);
});

test('AUDIT P2 — the menu consumes its Escape; the filter debounce dies with the element', async () => {
  const element = await mount();
  element.open();
  await frame();
  let pageEscapes = 0;
  const pageHandler = (event) => event.key === 'Escape' && pageEscapes++;
  dom.window.document.addEventListener('keydown', pageHandler);
  dom.window.document.dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true })
  );
  await frame();
  dom.window.document.removeEventListener('keydown', pageHandler);
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'the menu closed');
  assert.equal(pageEscapes, 0, 'and the page modal underneath never heard the keystroke');
  element.remove();

  const remote = await mount((el) => {
    el.setAttribute('remote', '');
    el.setAttribute('debounce', '20');
  });
  remote.open();
  await frame();
  const search = part(remote, 'search');
  search.value = 'q';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  let late = 0;
  remote.addEventListener('filter', () => late++);
  remote.remove();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(late, 0, 'no filter event fires on a detached element');
});

test('AUDIT P5 — focus() delegates to the effective trigger, built-in or slotted, either mode', async () => {
  const element = await mount();
  element.focus();
  assert.equal(root(element).activeElement, part(element, 'trigger'), 'shadow: focus lands on our trigger');
  element.remove();

  const slotted = dom.window.document.createElement('vera-select');
  const trigger = dom.window.document.createElement('button');
  trigger.slot = 'trigger';
  slotted.append(trigger);
  dom.window.document.body.append(slotted);
  slotted.options = OPTIONS;
  await frame();
  slotted.focus();
  assert.equal(dom.window.document.activeElement, trigger, 'a slotted trigger receives the delegation');
  slotted.remove();

  const light = await mount((el) => el.setAttribute('light', ''));
  light.focus();
  assert.equal(dom.window.document.activeElement, light.querySelector('[part="trigger"]'), 'light mode too');
  light.remove();
});

test('AUDIT P8 — single mode holds one; restore rejects non-strings; the last three strings are attributes', async () => {
  const element = await mount();
  element.value = ['a', 'b']; // multi-shaped in single mode
  assert.equal(element.value, 'a', 'single mode keeps the first entry, same as every pick path');

  element.formStateRestoreCallback(JSON.stringify(['b', 42, null, 'a']));
  assert.equal(element.value, 'b', 'non-string entries in restore state are discarded, single keeps first');
  element.remove();

  const worded = await mount((el) => {
    el.setAttribute('creatable', '');
    el.setAttribute('multi', '');
    el.setAttribute('loading', '');
    el.setAttribute('create-message', 'Invent “{label}”');
    el.setAttribute('remove-message', 'Drop {label}');
    el.setAttribute('loading-message', 'Scooping…');
  });
  worded.value = ['a'];
  await frame();
  part(worded, 'trigger').click();
  await frame();
  assert.equal(
    root(worded).querySelector('[part="pill-remove"]').getAttribute('aria-label'),
    'Drop Alpha',
    'the pill remove name interpolates the consumer’s words'
  );
  const search = part(worded, 'search');
  search.value = 'Mango';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await frame();
  assert.match(root(worded).querySelector('[data-create]').textContent, /Invent “Mango”/);
  worded.options = [];
  await frame();
  assert.match(part(worded, 'empty').textContent, /Scooping…/);
  worded.remove();
});

test('disabled means inert: gestures, keys, typeahead and open() all refuse — including via fieldset', async () => {
  const element = await mount((el) => el.setAttribute('disabled', ''));
  const trigger = part(element, 'trigger');
  assert.equal(trigger.getAttribute('tabindex'), '-1', 'a disabled trigger leaves the tab order');
  assert.equal(trigger.getAttribute('aria-disabled'), 'true');
  trigger.click();
  element.open();
  trigger.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'b', bubbles: true }));
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'nothing opens it');

  element.removeAttribute('disabled');
  await frame();
  element.formDisabledCallback(true); // what a disabled <fieldset> delivers
  await frame();
  element.open();
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'form disabling behaves identically');
  element.formDisabledCallback(false);
  element.remove();
});

test('input fires before change, once per commit; beforetoggle can veto; toggle reports the settled state', async () => {
  const element = await mount((el) => el.setAttribute('multi', ''));
  const order = [];
  element.addEventListener('input', () => order.push('input'));
  element.addEventListener('change', () => order.push('change'));
  element.addEventListener('toggle', (event) => order.push(`toggle:${event.newState ?? event.detail.newState}`));

  element.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true });
  element.open();
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'beforetoggle vetoed the open');

  element.open();
  await frame();
  element.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true });
  element.close();
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'open', 'the close direction vetoes too');
  element.close();
  await frame();
  assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'and un-vetoed close proceeds');
  element.open();
  await frame();

  element.open();
  await frame();
  root(element).querySelectorAll('[part="option"]')[0].click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[1].click();
  await frame();
  element.close();
  await frame();
  assert.deepEqual(
    order,
    ['toggle:open', 'toggle:closed', 'toggle:open', 'input', 'change', 'input', 'change', 'toggle:closed'],
    'platform order: input then change, one pair per commit; toggles bookend, vetoed transitions are silent'
  );
  element.remove();
});

test('formStateRestoreCallback rebuilds the selection — known values from options, unknown as placeholders', async () => {
  const element = await mount((el) => el.setAttribute('multi', '')); // restoring plural is a multi concern
  element.formStateRestoreCallback(JSON.stringify(['b', 'ghost']));
  await frame();
  assert.deepEqual(element.selectedOptions.map((o) => [o.value, o.label]), [['b', 'Beta'], ['ghost', 'ghost']]);
  element.formStateRestoreCallback('not json'); // hostile restore state must be a no-op
  assert.equal(element.selectedOptions.length, 2);
  element.remove();
});

test('form reset empties the selection; the change event carries a copy, not the store', async () => {
  const element = await mount();
  element.value = 'a';
  await frame();
  let detail;
  element.addEventListener('change', (event) => (detail = event.detail.selectedOptions));
  part(element, 'trigger').click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[1].click();
  await frame();
  detail.push({ label: 'X', value: 'x' });
  assert.equal(element.selectedOptions.length, 1, 'mutating the event detail cannot corrupt the store');

  element.formResetCallback();
  await frame();
  assert.equal(element.value, '', 'single-mode empty is the empty string');
  element.remove();
});

test('AUDIT — hover is not sticky: pointerleave clears data-active; click-open shows no phantom row', async () => {
  const element = await mount();
  part(element, 'trigger').click();
  await frame();
  assert.equal(
    root(element).querySelector('[part="option"][data-active]'),
    null,
    'a mouse open with nothing selected tints no row'
  );
  const rows = root(element).querySelectorAll('[part="option"]');
  /** Two moves with different coordinates: the first primes the parked-cursor guard. */
  rows[1].dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10 }));
  rows[1].dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientX: 11, clientY: 10 }));
  await frame();
  assert.ok(rows[1].hasAttribute('data-active'), 'hovering a row tints it');
  part(element, 'list').dispatchEvent(new dom.window.Event('pointerleave'));
  await frame();
  assert.equal(
    root(element).querySelector('[part="option"][data-active]'),
    null,
    'the tint leaves with the pointer — the last-hovered row does not keep it'
  );
  element.remove();
});

test('AUDIT — the listbox opts out of sequential focus explicitly (scroll containers are UA-focusable)', async () => {
  const element = await mount();
  part(element, 'trigger').click();
  await frame();
  assert.equal(
    part(element, 'list').getAttribute('tabindex'),
    '-1',
    'Chrome/Firefox implicitly tab-focus scrollable divs; the explicit -1 is the opt-out Tab depends on'
  );
  element.remove();
});

test('AUDIT — native IDL reflections: name/disabled/required/multi reflect, labels/form/type answer', async () => {
  const element = await mount((el) => el.setAttribute('name', 'flavor'));
  assert.equal(element.name, 'flavor', 'name reads the attribute');
  element.name = 'renamed';
  assert.equal(element.getAttribute('name'), 'renamed', 'name setter reflects');

  assert.equal(element.disabled, false);
  element.disabled = true;
  assert.equal(element.hasAttribute('disabled'), true, 'disabled = true is no longer a silent expando');
  element.disabled = false;
  assert.equal(element.hasAttribute('disabled'), false);

  element.required = true;
  assert.equal(element.hasAttribute('required'), true);

  assert.equal(element.type, 'select-one', 'the native <select> vocabulary');
  element.multi = true;
  assert.equal(element.hasAttribute('multi'), true, 'multi reflects like the rest');
  assert.equal(element.type, 'select-multiple');
  element.multi = false;

  /** jsdom's ElementInternals does not track form ownership on reparenting — presence is
   *  asserted here; the BEHAVIOR (form identity, labels list) is pinned in the browser suite. */
  assert.ok('form' in element, 'the form accessor exists');
  assert.ok('labels' in element, 'the labels accessor exists');
  element.remove();
});

test('AUDIT — a pre-upgrade `disabled = true` expando survives the dance like options does', async () => {
  /** The dance list must carry every accessor: an own property assigned before upgrade shadows
   *  the prototype accessor forever unless re-routed. */
  const element = dom.window.document.createElement('vera-select');
  element.disabled = true;
  element.name = 'early';
  dom.window.document.body.append(element);
  await frame();
  assert.equal(element.hasAttribute('disabled'), true, 'the early boolean reached the attribute');
  assert.equal(element.getAttribute('name'), 'early', 'the early string reached the attribute');
  element.remove();
});

test('AUDIT — a menu appearing under a PARKED cursor does not steal the keyboard highlight', async () => {
  const element = await mount();
  part(element, 'trigger').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await frame();
  const rows = root(element).querySelectorAll('[part="option"]');
  /** Engines re-dispatch boundary/move events with UNCHANGED coordinates when content appears
   *  under a resting mouse (Firefox, measured live). Same coords twice = parked, ignored. */
  rows[1].dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientX: 40, clientY: 40 }));
  rows[1].dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientX: 40, clientY: 40 }));
  await frame();
  assert.ok(rows[0].hasAttribute('data-active'), 'the keyboard starting point survives a parked cursor');
  part(element, 'trigger').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await frame();
  assert.ok(rows[1].hasAttribute('data-active'), 'and arrows continue from it');
  element.remove();
});

test('AUDIT — a [slot="value"] nested INSIDE a slotted trigger is found and stamped', async () => {
  /** Slot assignment reaches only direct host children, so the natural authoring shape
   *  (<button slot="trigger"><span slot="value">…) never reaches <slot name="value"> — the
   *  controller must find it in the slotted trigger's subtree. The demo card rendered its label
   *  from this stamp and silently never updated (measured). */
  const element = dom.window.document.createElement('vera-select');
  const trigger = dom.window.document.createElement('button');
  trigger.slot = 'trigger';
  const valueNode = dom.window.document.createElement('span');
  valueNode.setAttribute('slot', 'value');
  valueNode.textContent = 'Pick…';
  trigger.append(valueNode);
  element.append(trigger);
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  trigger.click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[0].click();
  await frame();
  assert.equal(valueNode.getAttribute('data-label'), 'Alpha', 'the nested value node is stamped');
  assert.equal(valueNode.textContent, 'Pick…', 'and its children are untouched — you slot it, you own it');
  element.remove();
});

test('AUDIT — value set BEFORE options resolves its label once options arrive', async () => {
  const element = dom.window.document.createElement('vera-select');
  dom.window.document.body.append(element);
  await frame();
  element.value = 'b';                       // no options yet -> placeholder label 'b'
  await frame();
  element.options = [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }];
  await frame();
  assert.equal(element.value, 'b', 'the value string holds');
  assert.equal(element.selectedOptions[0].label, 'Beta', 'the label upgraded from the raw value');
  assert.match(part(element, 'value').textContent, /Beta/, 'and the trigger shows it');
  element.remove();
});

/**
 * **The combination that used to spin forever**, in the DEFAULT shadow mode: HTML-authored options,
 * one of them `selected`, and a slotted trigger. Each is supported and each is harmless alone.
 *
 * The options observer watched the host subtree with `attributes: true`, which includes the ARIA
 * this component stamps onto a slotted trigger. Stamping woke the observer, the observer re-parsed
 * and re-seeded from `selected`, re-seeding re-rendered, the render stamped again — an infinite
 * SYNCHRONOUS loop inside one animation frame, so the page never painted again. Without `selected`
 * the re-parse settled on an equal value and stopped, which is why two thirds of the combination
 * looked fine.
 *
 * Written against a wall-clock DEADLINE rather than as a plain await, because the failure mode is a
 * hang: a test that reproduces it must fail, not take the suite down with it.
 */
test('authored options + selected + a slotted trigger do not spin the render loop', async () => {
  const element = dom.window.document.createElement('vera-select');
  element.setAttribute('aria-label', 'Flavor');
  element.innerHTML =
    '<option value="a">Alpha</option><option value="b" selected>Beta</option>' +
    '<button slot="trigger">Pick</button>';
  dom.window.document.body.append(element);

  /** Frames must keep arriving. If the loop is back, none do and the deadline ends the test. */
  const deadline = Date.now() + 2000;
  let frames = 0;
  while (frames < 6 && Date.now() < deadline) {
    await new Promise((resolve) => dom.window.requestAnimationFrame(resolve));
    frames++;
  }
  assert.ok(frames >= 6, `the render loop stalled — only ${frames} frames in 2s, which is the spin`);

  /** And it actually worked, so this is not passing on a component that failed to render. */
  assert.equal(element.options.length, 2, 'CONTROL: the authored options seeded the list');
  assert.equal(element.value?.value ?? element.value, 'b', 'CONTROL: `selected` seeded the value');
  assert.equal(
    element.querySelector('button')?.getAttribute('role'),
    'combobox',
    'CONTROL: the slotted trigger was wired'
  );
  element.remove();
});

/**
 * TSX hands a dash-named tag its bare props as PROPERTIES (`.light=${true}`), so every one-word
 * attribute needs a reflecting accessor or it lands as an inert expando: a Content Flow app's
 * `<vera-select light creatable placeholder="Choose">` took a shadow root, had no Create row and showed
 * the default placeholder.
 */
test('light, creatable and placeholder arrive as properties the way TSX sends them', async () => {
  const { transformJsx } = await load('jsx');
  const compiled = transformJsx('export const v = <vera-select light creatable placeholder="Choose"></vera-select>;', 'v.tsx');
  assert.match(compiled, /\.light=/, 'CONTROL: the compiler sends light as a property');
  const element = dom.window.document.createElement('vera-select');
  element.light = true;
  element.creatable = true;
  element.placeholder = 'Choose';
  dom.window.document.body.append(element);
  element.options = OPTIONS;
  await frame();
  assert.equal(element.shadowRoot, null, 'light: no shadow root');
  assert.equal(element.hasAttribute('creatable'), true, 'creatable reflects');
  assert.equal(element.querySelector('[part="value"]').getAttribute('data-placeholder'), 'Choose', 'the placeholder shows');
  element.light = false;
  assert.equal(element.hasAttribute('light'), false, 'and a false removes the attribute');
  element.remove();
});

/** Setting what it already holds rebuilds nothing — a template sets both on every render. */
test('options and value equal to what the dropdown holds are no-ops; icons compare by template', async () => {
  const icon = (id) => ({ strings: ICON_STRINGS, values: [id] });
  const build = () => [{ value: 'a', label: 'A', iconBefore: icon('a') }, { value: 'b', label: 'B', iconBefore: icon('b') }];
  const element = await mount((el) => el.setAttribute('multi', ''));
  element.options = build();
  element.value = ['a'];
  await frame();
  const before = element.options;
  element.options = build();
  element.value = ['a'];
  assert.equal(element.options[0], before[0], 'an equal set kept the same option objects');
  const shared = element.options;
  shared[0].label = 'Changed';
  element.options = shared;
  assert.equal(element.options[0].label, 'Changed', 'CONTROL: re-assigning mutated objects still applies');
  element.options = [{ value: 'a', label: 'A2' }, { value: 'b', label: 'B' }];
  assert.equal(element.options[0].label, 'A2', 'a real change applies');
  element.remove();
});
const ICON_STRINGS = Object.freeze(['<i>', '</i>']);

/** Round 3: pre-upgrade properties, re-assigned mutations, new labels, and a mode decided once. */
test('light set before upgrade, mutated options re-assigned, and a new label for the same value all apply', async () => {
  const early = dom.window.document.createElement('vera-select');
  /** What a set before the definition loaded leaves: an own data property shadowing the accessor. */
  Object.defineProperty(early, 'light', { value: true, writable: true, configurable: true, enumerable: true });
  dom.window.document.body.append(early);
  early.options = OPTIONS;
  await frame();
  assert.equal(early.shadowRoot, null, 'the early light survived the upgrade');
  assert.equal(Object.hasOwn(early, 'light'), false, 'and was re-routed through the accessor');

  const opts = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
  early.options = opts;
  opts[0].label = 'X';
  early.options = opts;
  assert.equal(early.options[0].label, 'X', 'a mutated array re-assigned applies');

  early.value = 'a';
  early.value = [{ value: 'a', label: 'Alpha, renamed' }];
  assert.equal(early.selectedOptions[0].label, 'Alpha, renamed', 'a full option carries its new label');

  early.light = false;
  early.remove();
  dom.window.document.body.append(early);
  await frame();
  assert.equal(early.shadowRoot, null, 'light flipped after connect does not grow a second, shadow UI on reconnect');
  early.remove();
});

/** Round 4: the dropdown holds the caller's own objects — getters and store-backed options work as given. */
test('class-instance options, store-backed in-place writes, and a re-assigned value object all apply', async () => {
  class Country {
    constructor(code, name) { this.code = code; this.name = name; }
    get value() { return this.code; }
    get label() { return this.name; }
  }
  const element = await mount();
  element.options = [new Country('fr', 'France'), new Country('de', 'Germany')];
  element.value = 'de';
  await frame();
  const rowText = () => [...root(element).querySelectorAll('[role="option"]')].map((row) => row.textContent.trim()).join('|');
  assert.equal(element.selectedOptions[0].label, 'Germany', 'getter-backed options resolve');

  const { createStore } = await load('core');
  const state = createStore({ opts: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] });
  element.options = state.opts;
  element.value = 'a';
  await frame();
  state.opts[0].label = 'A2';
  await frame();
  assert.equal(element.selectedOptions[0].label, 'A2', "a store's in-place write reaches the dropdown");

  const pick = { value: 'b', label: 'Beta' };
  element.value = pick;
  pick.label = 'Beta 2';
  element.value = pick;
  assert.equal(element.selectedOptions[0].label, 'Beta 2', 'the same object re-assigned with a new label applies');
  void rowText;
  element.remove();
});

/**
 * **A chosen bubble shows the option's icon** (Content Flow, 2026-09-27: "Informational ✕", never its
 * icon). A template or a string renders in both places; a DOM node — what `slot="icon"` markup parses
 * to — is copied, because a node is in one place only, and the copy is made once and reused so a
 * re-render does not replace it.
 */
test('multi: each bubble shows its option’s iconBefore, and a DOM-node icon is copied once', async () => {
  const { html } = await load('core');
  const dot = dom.window.document.createElement('i');
  dot.className = 'dot';
  const element = await mount((el) => el.setAttribute('multi', ''));
  element.options = [
    { label: 'Story', value: 'story', iconBefore: dot },
    { label: 'Tips', value: 'tips', iconBefore: html`<b class="tip-icon">T</b>` },
    { label: 'Plain', value: 'plain', iconBefore: '★' },
    { label: 'Bare', value: 'bare' },
  ];
  element.value = ['story', 'tips', 'plain', 'bare'];
  part(element, 'trigger').click();
  await frame();

  const pills = [...root(element).querySelectorAll('[part="pill"]')];
  const icons = pills.map((pill) => pill.querySelector('[part="pill-icon"]'));
  assert.equal(pills.length, 4, 'CONTROL: four bubbles');
  assert.ok(icons[0]?.querySelector('i.dot'), 'the node icon is in its bubble');
  assert.notEqual(icons[0].querySelector('i.dot'), dot, '— as a copy');
  assert.equal(dot.isConnected, true, 'and the original is still in the open list');
  assert.ok(root(element).querySelector('[part="option"] i.dot') === dot, 'in its own row');
  assert.ok(icons[1]?.querySelector('b.tip-icon'), 'a template icon renders in the bubble too');
  assert.equal(icons[2]?.textContent, '★', 'and a string');
  assert.equal(icons[3], null, 'an option without an icon gets no icon part');
  assert.equal(icons[0].getAttribute('aria-hidden'), 'true', 'decorative, as in the list: the label names it');
  assert.ok(icons[0].compareDocumentPosition(pills[0].querySelector('[part="pill-remove"]')) & 4, 'before the label and ✕');

  const copy = icons[0].querySelector('i.dot');
  element.value = ['story', 'tips'];
  await frame();
  assert.equal(root(element).querySelector('[part="pill-icon"] i.dot'), copy, 'a re-render keeps the same copy');
  element.remove();
});

/**
 * **`clearable`: back to nothing chosen** (Content Flow, 2026-10-01: an optional one-choice field could never be emptied
 * again). A clear control while something is chosen — named for the field, as the pills are named for their option —
 * firing `input` then `change` with an empty value; Delete on the trigger clears (Backspace too in single mode; in
 * multi Backspace keeps removing the last pill). Multi mode clears every pill (Brian, 2026-10-07).
 */
const key = (element, name) =>
  part(element, 'trigger').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const pickAt = async (element, index) => {
  part(element, 'trigger').click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[index].click();
  await frame();
};

for (const light of [false, true])
  test(`clearable, single${light ? ', light DOM' : ''}: the control appears once chosen, clears, and fires input then change with ''`, async () => {
    const element = await mount((el) => {
      el.setAttribute('clearable', '');
      el.setAttribute('aria-label', 'Tone');
      if (light) el.setAttribute('light', '');
    });
    assert.equal(part(element, 'clear'), null, 'nothing chosen: no clear control');
    await pickAt(element, 0);
    assert.equal(element.value, 'a');
    const clear = part(element, 'clear');
    assert.ok(clear, 'chosen: the clear control is there');
    assert.equal(clear.getAttribute('aria-label'), 'Clear Tone', 'named for the field');
    const order = [];
    element.addEventListener('input', () => order.push('input'));
    element.addEventListener('change', (event) => order.push(`change:${JSON.stringify(event.detail.value)}`));
    clear.click();
    await frame();
    assert.equal(element.value, '', 'back to nothing chosen');
    assert.deepEqual(order, ['input', 'change:""'], 'input then change, with the empty value');
    assert.equal(part(element, 'menu').getAttribute('data-state'), 'closed', 'clearing does not open the menu');
    assert.equal(part(element, 'clear'), null, 'and the control is gone again');
    element.remove();
  });

test('clearable, single: Backspace and Delete on the trigger clear', async () => {
  for (const name of ['Backspace', 'Delete']) {
    const element = await mount((el) => el.setAttribute('clearable', ''));
    await pickAt(element, 1);
    assert.equal(element.value, 'b');
    key(element, name);
    await frame();
    assert.equal(element.value, '', `${name} cleared`);
    element.remove();
  }
});

test('clearable, multi: the control clears every pill; Delete clears all, Backspace still removes only the last', async () => {
  const element = await mount((el) => {
    el.setAttribute('clearable', '');
    el.setAttribute('multi', '');
  });
  part(element, 'trigger').click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[0].click();
  await frame();
  root(element).querySelectorAll('[part="option"]')[1].click();
  await frame();
  assert.deepEqual(element.value, ['a', 'b']);
  key(element, 'Backspace');
  await frame();
  assert.deepEqual(element.value, ['a'], 'Backspace keeps the chips gesture');
  key(element, 'Delete');
  await frame();
  assert.deepEqual(element.value, [], 'Delete clears all');
  root(element).querySelectorAll('[part="option"]')[1].click();
  await frame();
  let detail = null;
  element.addEventListener('change', (event) => (detail = event.detail.value));
  part(element, 'clear').click();
  await frame();
  assert.deepEqual(element.value, [], 'the control clears every pill');
  assert.deepEqual(detail, [], 'change carries the empty array');
  element.remove();
});

test('clearable: the name falls back without a label, and clear-message rewords it', async () => {
  const element = await mount((el) => el.setAttribute('clearable', ''));
  await pickAt(element, 0);
  assert.equal(part(element, 'clear').getAttribute('aria-label'), 'Clear selection', 'no label: a generic name');
  element.setAttribute('aria-label', 'Tone');
  element.setAttribute('clear-message', 'Remove {label}');
  await frame();
  assert.equal(part(element, 'clear').getAttribute('aria-label'), 'Remove Tone');
  element.remove();
});

test('not clearable, or disabled: no control, and Delete clears nothing', async () => {
  const plain = await mount();
  await pickAt(plain, 0);
  assert.equal(part(plain, 'clear'), null);
  key(plain, 'Delete');
  await frame();
  assert.equal(plain.value, 'a', 'not clearable: kept');
  plain.remove();
  const off = await mount((el) => el.setAttribute('clearable', ''));
  await pickAt(off, 0);
  off.setAttribute('disabled', '');
  await frame();
  assert.equal(part(off, 'clear'), null, 'disabled: no control');
  key(off, 'Delete');
  await frame();
  assert.equal(off.value, 'a', 'disabled: kept');
  off.remove();
});

test('clearable reflects as a property, as searchable does', async () => {
  const element = await mount();
  assert.equal(element.clearable, false);
  element.clearable = true;
  assert.equal(element.hasAttribute('clearable'), true);
  element.clearable = false;
  assert.equal(element.hasAttribute('clearable'), false);
  element.remove();
});

const keyOn = (node, key, more = {}) => {
  const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, ...more });
  node.dispatchEvent(event);
  return event.defaultPrevented;
};
const removeButtons = (element) => [...root(element).querySelectorAll('[part="pill-remove"]')];
const multi = (more = '') =>
  mount((element) => {
    element.toggleAttribute('multi', true);
    for (const name of more.split(' ').filter(Boolean)) element.toggleAttribute(name, true);
    element.value = ['a', 'b'];
  });

test('a disabled multi select has no remove buttons, and one pressed before the next render removes nothing (CONTROL: enabled it does)', async () => {
  const element = await multi();
  const [first] = removeButtons(element);
  element.disabled = true;
  first.click();
  assert.deepEqual(element.value, ['a', 'b']);
  await frame();
  assert.equal(removeButtons(element).length, 0);
  element.disabled = false;
  await frame();
  removeButtons(element)[0].click();
  assert.deepEqual(element.value, ['b'], 'CONTROL');
  element.remove();
});

test('a key on a remove or clear button is that button\'s: the list stays closed and no pill goes (CONTROL: on the trigger they act)', async () => {
  const element = await multi('clearable');
  const trigger = root(element).querySelector('[part="trigger"]');
  for (const button of [removeButtons(element)[0], root(element).querySelector('[part="clear"]')]) {
    assert.deepEqual([keyOn(button, 'Enter'), keyOn(button, ' '), keyOn(button, 'Backspace'), keyOn(button, 'x')], [false, false, false, false]);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.deepEqual(element.value, ['a', 'b']);
  }
  keyOn(trigger, 'Backspace');
  assert.deepEqual(element.value, ['a'], 'CONTROL');
  keyOn(trigger, 'Enter');
  await frame();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'CONTROL');
  element.remove();
});

test('arrows on a remove button while the list is open move no row (CONTROL: on the trigger they do)', async () => {
  const element = await multi();
  const trigger = root(element).querySelector('[part="trigger"]');
  keyOn(trigger, 'ArrowDown');
  await frame();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'CONTROL, open');
  const row = () => root(element).querySelector('[data-active]')?.textContent.trim() ?? null;
  const before = row();
  assert.deepEqual([keyOn(removeButtons(element)[0], 'ArrowDown'), keyOn(removeButtons(element)[0], 'ArrowUp')], [false, false]);
  await frame();
  assert.equal(row(), before);
  keyOn(trigger, 'ArrowDown');
  await frame();
  assert.notEqual(row(), before, 'CONTROL');
  element.remove();
});

test('in a shadow root, input is heard outside it and change is not, as a native control\'s (CONTROL: both are heard inside)', async () => {
  const element = await multi();
  const outer = dom.window.document.body.appendChild(dom.window.document.createElement('div'));
  const shadow = outer.attachShadow({ mode: 'open' });
  shadow.append(element);
  await frame();
  const heard = [];
  for (const type of ['input', 'change']) {
    shadow.addEventListener(type, () => heard.push(`in ${type}`));
    outer.addEventListener(type, () => heard.push(`out ${type}`));
  }
  removeButtons(element)[0].click();
  assert.deepEqual(heard, ['in input', 'out input', 'in change']);
  outer.remove();
});

test('keys of an input method\'s composition pick, create and remove nothing (CONTROL: plain, they do)', async () => {
  const element = await multi('creatable');
  const trigger = root(element).querySelector('[part="trigger"]');
  for (const more of [{ isComposing: true }, { keyCode: 229 }]) {
    keyOn(trigger, 'Backspace', more);
    assert.deepEqual(element.value, ['a', 'b']);
  }
  element.open();
  await frame();
  const search = root(element).querySelector('[part="search"]');
  search.value = 'new';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true, composed: true }));
  await frame();
  for (const more of [{ isComposing: true }, { keyCode: 229 }]) {
    keyOn(search, 'Enter', more);
    assert.deepEqual(element.value, ['a', 'b']);
  }
  keyOn(search, 'Enter');
  assert.deepEqual(element.value, ['a', 'b', 'new'], 'CONTROL');
  element.remove();
});

test('picking the one already chosen closes the list and says nothing (CONTROL: another one is said)', async () => {
  const element = await mount((each) => (each.value = 'a'));
  const heard = [];
  for (const type of ['input', 'change']) element.addEventListener(type, () => heard.push(type));
  for (const index of [0, 1]) {
    element.open();
    await frame();
    const trigger = root(element).querySelector('[part="trigger"]');
    assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'CONTROL: open');
    root(element).querySelectorAll('[part="option"]')[index].click();
    assert.deepEqual(heard, index === 0 ? [] : ['input', 'change'], index === 0 ? 'the same one' : 'CONTROL');
    /** Closing on a pick was already so before this row; it is held here because the no-change branch must keep it. */
    await frame();
    assert.equal(trigger.getAttribute('aria-expanded'), 'false', index === 0 ? 'the same one closes the list' : 'another closes it');
  }
  element.remove();
});

test('a pill removed by its focused button hands focus to the next one\'s, else the one before, else the trigger', async () => {
  /** From the first pill the next one's button takes it; from the last, the one before; from the only one, the trigger. */
  for (const start of ['first', 'last']) {
    const element = await multi();
    const focus = () => (element.shadowRoot ?? dom.window.document).activeElement;
    const [first, second] = removeButtons(element);
    const [pressed, other] = start === 'first' ? [first, second] : [second, first];
    pressed.focus();
    assert.equal(focus() === pressed, true, `CONTROL: ${start} focused`);
    pressed.click();
    await frame();
    assert.deepEqual(element.value, start === 'first' ? ['b'] : ['a'], `CONTROL: ${start} removed`);
    assert.equal(focus() === other, true, start === 'first' ? "the next one's" : 'the one before');
    other.click();
    await frame();
    assert.equal(focus() === root(element).querySelector('[part="trigger"]'), true, `${start}: the only one, then the trigger`);
    element.remove();
  }
});

test('Home and End in the search line are the text\'s, ArrowUp opens a closed list, and one option is "1 option"', async () => {
  const element = await mount((each) => each.toggleAttribute('searchable', true));
  const trigger = root(element).querySelector('[part="trigger"]');
  assert.equal(keyOn(trigger, 'ArrowUp'), true);
  await frame();
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  const search = root(element).querySelector('[part="search"]');
  assert.deepEqual([keyOn(search, 'End'), keyOn(search, 'Home'), keyOn(search, 'ArrowDown')], [false, false, true], 'CONTROL: the last moves the row');
  search.value = 'beta';
  search.dispatchEvent(new dom.window.Event('input', { bubbles: true, composed: true }));
  await frame();
  assert.equal(root(element).querySelector('[part="status"]').textContent, '1 option');
  element.remove();
});
