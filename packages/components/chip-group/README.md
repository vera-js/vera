# @vera-components/chip-group

Your own chips made one tab stop, by a mark on the element around them. The tag, `<vera-chip-group>`, does the same.

<!-- recipe -->
```js
import '@vera-components/chip';
import '@vera-components/chip-group/plain';

document.body.innerHTML = `
  <div data-vera-chip-group role="toolbar" aria-label="Tags">
    <ul role="list">
      <li data-vera-chip>Design <button type="button" aria-label="Remove Design"></button></li>
      <li data-vera-chip>Research <button type="button" aria-label="Remove Research"></button></li>
      <li data-vera-chip>Writing <button type="button" aria-label="Remove Writing"></button></li>
    </ul>
  </div>`;
document.querySelector('[data-vera-chip-group]').addEventListener('click', (event) => {
  event.target.closest('button')?.closest('[data-vera-chip]')?.remove();
});
```

## On your own element

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/chip-group/dist/vera-chip-group.css" />`, or import `@vera-components/chip-group/chip-group.css` with a
bundler. Everything below is the same with the tag and with the mark, which is served a frame after it is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds no roles until then: call `adopt(document)`, from the same import, after you add one. Write `role="toolbar"` yourself, as above, and a screen reader has the group and its name from the start. Where there is none the import writes it. Write it around a list, not on it: the role would take the list's place. In a
shadow root, link the sheet and call `adopt(root)` from the same import, once for each root.

**Put your chips in it**, at any depth: anything with `data-vera-chip`, or `<vera-chip>`, with `@vera-components/chip`'s look or your own. Each
chip's own control is an item: the `<button>` that removes it, a link the chip is (a tag that goes to its page), or a filter
chip's checkbox, each a direct child of the chip. Delete and Backspace click buttons only, never a link. A
radio is not one: radios of one name already are one tab stop, moved by the arrows, by the browser. A chip in a `hidden` subtree
is passed over, and so is a disabled control. The element writes `role="toolbar"` on the host, where you wrote no role, and
`tabindex` on the items. It renders nothing and never moves your nodes; what it writes is given back when it goes.

**Before the script runs** each button and checkbox is its own tab stop, as served.

| Key | Does |
| --- | --- |
| Tab | enters the row on the chip last used, and leaves it in one more stop |
| Left, Right | the chip before and after, swapped in right to left; past an end, the other end |
| Up, Down | where the row wraps, the nearest chip of the line above or below, by where they are drawn |
| Home, End | the first and the last chip |
| Delete, Backspace | on a remove button, clicks it |
| Space | the browser's: a checkbox is selected, a button pressed |

**Removing is yours**: Delete and Backspace click the chip's button, so your own listener removes it, at once or after a server
agreed. An `aria-disabled="true"` button is not clicked.

**Focus stays in the row.** When the chip that had focus goes (removed, or `hidden`), however it went, focus goes to the chip now
in its place, else the one before. A focus your code moved itself is left where it is. With no chip left, focus is yours: move
it to whatever adds chips.

**Look.** The host, or a list that is its child, is a wrapping row with a gap, and a list loses its markers: write
`<ul role="list">`, since Safari is said to stop announcing a list with none (not tested). In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.
`data-vera-look="none"` on the host drops it.

**Development warns** (once, with a code) when the group has no `aria-label` or `aria-labelledby`.

`@vera-components/chip-group/element` exports `defineAs(tag)`, to register the element under a tag of your own, with no side
effect at import.

**Not tested:** any screen reader, a phone, Safari itself. The rows for the three engines run on Playwright's Chromium, Firefox
and WebKit, on Windows.

## The tag, `<vera-chip-group>`

```js
import '@vera-components/chip';
import '@vera-components/chip-group';

document.body.innerHTML = `
  <vera-chip-group aria-label="Tags">
    <ul role="list">
      <li data-vera-chip>Design <button type="button" aria-label="Remove Design"></button></li>
      <li data-vera-chip>Research <button type="button" aria-label="Remove Research"></button></li>
      <li data-vera-chip>Writing <button type="button" aria-label="Remove Writing"></button></li>
    </ul>
  </vera-chip-group>`;
document.querySelector('vera-chip-group').addEventListener('click', (event) => {
  event.target.closest('button')?.closest('[data-vera-chip]')?.remove();
});
```

## As one file you can edit

`@vera-components/chip-group/kit` is `<vera-chip-group>` as one readable file, `kit/vera-chip-group.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/chip-group/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/chip-group/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-chip-group>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/roving-focus`, `@verajs/styles`, `@vera-components/chip-group/behavior` and `@vera-components/chip-group/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/chip-group` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
