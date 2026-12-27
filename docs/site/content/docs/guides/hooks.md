---
title: Hooks
entry-id: verahooks1
status: published
position: 13
summary: The hard parts of a control, such as keys and dismissal, for your own markup.
---
A hook here is a function that gives an element behavior, with no markup and no styles. Use one when you build a control of your own.

```sh
npm install @verajs/hooks
```

This closes a panel when someone presses outside it or presses Escape:

```js
import { lightDismiss } from '@verajs/hooks/light-dismiss';

const panel = document.createElement('div');
panel.textContent = 'Filters';
panel.hidden = true;
document.body.append(panel);

const dismiss = lightDismiss(panel, () => {
  panel.hidden = true;
  dismiss.deactivate();
});

panel.hidden = false;
dismiss.activate();
```

Call `activate()` each time the panel opens, and `deactivate()` each time it closes.

Each hook is a file of its own, so a page loads only what it uses. Only `selectable` needs `@verajs/core`.

If you want a finished control, look in [Components](/docs/components) first. They are built on these.

## Choose a hook

- **`anchor`** places a layer next to its target.
- **`announce`** tells a screen reader that something changed.
- **`focus-handoff`** moves the focus to the next row when the one that had it leaves the list.
- **`labeled`** connects a field to its label, hint and errors. See [forms](/docs/guides/forms).
- **`light-dismiss`** closes on a press outside or on Escape.
- **`roving-focus`** moves through a group with the arrow keys.
- **`selectable`** does what a select does, for your own markup.
- **`sortable`** lets someone put items in order, by dragging or with keys.
- **`typeahead`** jumps to an item as someone types.
- **`virtual-range`** says which rows of a long list to draw.

Import each from its own name, such as `@verajs/hooks/anchor`.

## Move through a group with arrow keys

Tab enters the group once, and the arrow keys move inside it.

```js
import { rovingFocus } from '@verajs/hooks/roving-focus';

const roving = rovingFocus(toolbar, {
  items: () => [...toolbar.querySelectorAll('button')],
  orientation: 'horizontal',
  onMove: (item) => {},
});
```

- `orientation` is required: `'horizontal'`, `'vertical'` or `'both'`.
- Call `roving.refresh()` after you add or remove items.
- Call `roving.release()` when you are done with it. Every `tabindex` goes back to what it was.

## Tell a screen reader what changed

```js
import { announce } from '@verajs/hooks/announce';

announce(form, 'Saved');
announce(form, 'Card declined', { politeness: 'assertive' });
announce(field, `${left} characters left`, { key: 'count' });
```

- `assertive` interrupts. Keep it for errors that stop someone.
- `key` keeps only the last of many quick messages.

## Draw only the rows in view

`createVirtualRange` does the arithmetic. You draw the rows it names.

```js
import { createVirtualRange } from '@verajs/hooks/virtual-range';

const rows = createVirtualRange({ count: 100000, estimate: 40 });
rows.measure(3, 72);
rows.range({ top: 4000, height: 600, travel: 1 });
```

`estimate` is the height of a row you have not measured. `range` gives `start` and `end`, where `end` is one past the last row.

## Clean up in a component

A hook that returns `release` holds on to the element until you call it. In a component, call it from the function an [effect](/docs/guides/state) returns, which runs when the element is removed.
