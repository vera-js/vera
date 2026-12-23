---
title: Listbox
entry-id: verblistbx
entry-type: component
status: published
summary: A list that stays open, where people choose one thing or several.
package: listbox
---
## Write it

Put your own list of checkboxes inside `<vera-listbox>`, and give it a name.

```html
<form>
  <vera-listbox aria-label="Send to" required>
    <ul>
      <li><label><input type="checkbox" name="to" value="ann" checked> Ann</label></li>
      <li><label><input type="checkbox" name="to" value="ben"> Ben <small data-vera-part="description">On call</small></label></li>
    </ul>
  </vera-listbox>
</form>
```

- The checkboxes are what your form sends. The script hides them and shows a check mark.
- For one choice only, use radios with the same `name`.
- `required` asks for at least one. `required-message` sets the message.
- A `<legend>` doesn't name the list. Use `aria-label`, or a `<label for>`.

To know what was chosen, listen for `change`, and read the checkboxes.

For a few choices to compare, use a [radio group](/docs/components/radio-group). To save space, use a [select](/docs/components/select).

## Know the keys

Tab enters the list once. The arrow keys move, and a letter jumps to a row. With checkboxes, Space chooses, Shift with an arrow chooses several, and Ctrl+A chooses all. With radios, the arrow keys choose too.

## Group the rows

Put a list inside a row, after the group's name.

```html
<li><span>Support</span>
  <ul>
    <li><label><input type="checkbox" name="to" value="ben"> Ben</label></li>
  </ul>
</li>
```

## Choose without a form

Rows without checkboxes work with `selection`: `single`, `multiple`, or `extended`, where a press chooses only that row unless Ctrl or Shift is held. They send `listboxselect`, with the chosen rows in `detail.items`.

```html
<vera-listbox aria-label="Layers" selection="multiple">
  <ul><li aria-selected="true">Background</li><li>Text</li></ul>
</vera-listbox>
```

`layout="grid"` puts the rows side by side, for pictures.

## Know what would surprise you

- Don't put links or other buttons in a row. A screen reader can't reach them.
- In a [field](/docs/components/field), mark the listbox `data-vera-part="control"`.
- The list scrolls after 20em. Set `max-block-size` on your list to change that.
