# @vera-components/toolbar

`<vera-toolbar>`: a toolbar over your own controls, wired in place.

**Put your controls in it.** The host is the toolbar: every button, link, field and select inside it, at any depth, is
an item, in document order. The element writes `role="toolbar"` on the host (where you wrote no role) and manages `tabindex` on the items. It
renders nothing of its own and never moves your nodes; what it writes is given back when the element is removed.

<!-- recipe -->
```js
import '@vera-components/toolbar';

document.body.innerHTML = `
  <vera-toolbar aria-label="Formatting" toggles>
    <button type="button" aria-pressed="false">Bold</button>
    <button type="button" aria-pressed="false">Italic</button>
    <hr>
    <span role="radiogroup" aria-label="Alignment">
      <button type="button" role="radio" aria-checked="true">Left</button>
      <button type="button" role="radio" aria-checked="false">Center</button>
    </span>
    <input type="search" aria-label="Find">
  </vera-toolbar>`;
```

**Before the script runs** the toolbar is a row of working controls, each its own tab stop.

**Keys.** One tab stop: Tab enters the toolbar on the control last used, and the next Tab leaves it. Until focus
first enters, each control stays its own stop, as served (the toolbar does no work for focus nobody gives it), so the
first entry lands where the browser's Tab puts it: the first control shown going forward, the last going back with
Shift+Tab, and that control becomes the stop. A control by role alone (`<span role="button">`) is given
`tabindex="0"` so it can be reached; one you gave a `tabindex` keeps yours. Left and Right
move between controls (swapped in right to left), Home and End go to the first and last, and moving past an end wraps.
With `orientation="vertical"` (written as `aria-orientation`) Up and Down move instead. A disabled control is passed
over, and so is one the page does not render (`display: none`); an `aria-disabled` one stays reachable, as the ARIA
Authoring Practices ask, so a screen reader can find it.

**Fields keep their keys.** A text field keeps Home and End, and keeps Left and Right while its caret can still move
that way: the next Left at the start of the field, or Right at its end, leaves it. A selection collapses first, as it
does anywhere. A field whose caret the engine does not report keeps both: a date or time field moves between its own
segments, and a contenteditable (its caret is the document's selection) keeps Left and Right until Tab. A range keeps
Left and Right (they set its value); a select, a textarea, and number, date, time, month and week fields keep Up and
Down. Tab always leaves.

**Toggles and radios work on a press, with `toggles`.** Opt-in: without it, `aria-pressed` and `aria-checked` are your
page's own (a framework rendering them from its state keeps sole charge). With `toggles` on the host, a
`<button aria-pressed>` flips `aria-pressed` when pressed (by pointer, Space or Enter). A `role="radio"` sets
`aria-checked="true"` and clears its group's other radios (the nearest `role="radiogroup"`, or the whole toolbar: two
radio groups need two `radiogroup`s), and Space or Enter press a control that is not a native button. Each fires
`beforetoolbartoggle` on the control first, bubbling and cancelable, with `detail: { item, on, reason }` (`reason` is
`'pointer'` or `'keyboard'`), then `toolbartoggle` after.
Your own `click` listener runs before the change; listen for `toolbartoggle` to read the new state. An `aria-disabled`
control does not toggle.

**Separators.** An `<hr>` or `role="separator"` gets `role="separator"` and the `aria-orientation` across the toolbar, unless you
wrote one. Separators and controls your framework adds later are wired as they come.

**What is not an item.** A control inside a popup the toolbar holds (a menu, a listbox, a dialog, a tree, a grid, a
`popover`), inside a `hidden` subtree, or inside another toolbar: that composite moves its own focus. A menu button's
trigger is an item; its menu is not.

**Look.** A wrapping row with a small gap (a column when vertical); separators are a 1px `--vera-border` line, and a
pressed toggle or checked radio gets a tint and an edge of `--vera-accent` (an outline in `Highlight` in forced colors) and keeps its words' color (a page that sets both `background` and `box-shadow` on its buttons draws its own); a `<vera-button>` shows it by its own variant and fill. Your controls keep their own look.
`data-vera-look="none"` on the host drops it.

**With no look of ours.** `import '@vera-components/toolbar/structure'` in place of `@vera-components/toolbar` registers the same element with the one tab stop, the arrows, the toggles, the separators' roles and the More button, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/toolbar/toolbar.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the row and what is on. The host is an inline element (a block one with a More button) until you give it a `display`; `display: flex` with `flex-wrap: wrap` is the row the look has. Show a pressed toggle (`[aria-pressed="true"]`) and a chosen radio (`[role="radio"][aria-checked="true"]`) by more than a background, which forced colors take away. `[role="separator"]` is your `<hr>`, or whatever element you wrote: give it a line across the row.

**Development warns** (once, with a code) when the toolbar has no `aria-label` or `aria-labelledby`, and when it holds
fewer than three controls a task after it connects (so controls a framework appends first are counted): a toolbar is for
groups of three or more.

**More, for a row that runs out of room.** Without it the row wraps. Write the button, last, and the toolbar stays one
row, with what does not fit behind it:

```html
<vera-toolbar aria-label="Formatting">
  <button type="button">Bold</button>
  <button type="button">Italic</button>
  <hr>
  <button type="button">Undo</button>
  <button type="button" data-vera-part="more" hidden>More</button>
</vera-toolbar>
```

- Before the script runs every control is shown and the row wraps. Write the button `hidden`, so that it is not there
  while it can do nothing; the toolbar takes that off.
- The controls that do not fit are hidden where they stand, never moved or copied: out of the row, the Tab order, the
  arrows and the accessibility tree. The button is shown only while there are any.
- A press shows them all and the row wraps, with `aria-expanded="true"` on the button. Another press closes it, and so
  does Escape on a control, with focus going to the button. When everything fits again, the button goes and it is closed.
- A child of the toolbar goes whole: a `radiogroup` is never cut in two. A separator goes with the controls it parted.
  Children written after the button are the first to go.
- The control with the focus stays shown, however narrow the row, until the row is next measured without it. If the
  button has the focus as it goes, focus moves to the first control that was behind it.
- A control you hid (`hidden`, `display: none`) stays hidden and takes no room. Controls added, removed or resized
  are measured again, and so is a toolbar that was not rendered, once it is shown.
- It works with the look off. An `!important` `display` in a control's own `style` is the one thing that keeps it in the row.
- A vertical toolbar has no row to fold: every control is shown and the button is not.

`@vera-components/toolbar/element` exports `defineAs(tag)`, to register the element under a tag of your own, with no
side effect at import.

## As one file you can edit

`@vera-components/toolbar/kit` is `<vera-toolbar>` as one readable file, `kit/vera-toolbar.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/toolbar/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/toolbar/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-toolbar>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/roving-focus`, `@verajs/styles`, `@vera-components/toolbar/behavior` and `@vera-components/toolbar/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/toolbar` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
