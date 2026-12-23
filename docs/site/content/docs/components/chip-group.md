---
title: Chip group
entry-id: verbchipgr
entry-type: component
status: published
summary: A row of chips that is one Tab stop, with arrow keys to move between them.
package: chip-group
---
## Write it

Put your [chips](/docs/components/chip) inside `<vera-chip-group>`, and give it a name.

```html
<vera-chip-group aria-label="Tags">
  <ul role="list">
    <li data-vera-chip>Design <button type="button" aria-label="Remove Design"></button></li>
    <li data-vera-chip>Research <button type="button" aria-label="Remove Research"></button></li>
    <li data-vera-chip>Writing <button type="button" aria-label="Remove Writing"></button></li>
  </ul>
</vera-chip-group>
```

- `aria-label` is needed. A screen reader can't tell two rows apart without it.
- The chip's look is a package of its own. Import `@vera-components/chip` too, or write your own look.
- Each button, link or checkbox must be a direct child of its chip.

## Remove a chip

The group removes nothing itself. Listen for the press and take the chip out.

```js
group.addEventListener('click', (event) => {
  event.target.closest('button')?.closest('[data-vera-chip]')?.remove();
});
```

The focus then goes to the chip that took its place, even if you remove it later, when your server has answered. When no chip is left, move the focus yourself.

## Know the keys

- Tab enters the row at the chip last used, and leaves it again.
- Left and Right move, and go around at the ends.
- Up and Down move between lines when the row wraps.
- Home and End go to the first and the last chip.
- Delete and Backspace press a chip's remove button.

## Use it for filters

Chips with checkboxes work too. Space selects one.

```html
<fieldset>
  <legend>Size</legend>
  <vera-chip-group aria-label="Size">
    <label data-vera-chip><input type="checkbox" name="size" value="small"> Small</label>
    <label data-vera-chip><input type="checkbox" name="size" value="medium" checked> Medium</label>
  </vera-chip-group>
</fieldset>
```

Radios don't need a group. The browser already moves between them with the arrow keys.
