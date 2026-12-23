# @vera-components/chip-group

`<vera-chip-group>`: your own chips made one tab stop, wired in place.

<!-- recipe -->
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

**Put your chips in it**, at any depth: anything with `data-vera-chip`, with `@vera-components/chip`'s look or your own. Each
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
