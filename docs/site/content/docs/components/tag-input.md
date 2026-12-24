---
title: Tag input
entry-id: verctaginp
entry-type: component
status: published
summary: A field where people type several short words, each kept as a tag.
package: tag-input
---
## Write it

Write a list of checkboxes for the tags there are, and a text input for new ones. Give them all the same `name`.

```html
<vera-tag-input max="5">
  <fieldset>
    <legend>Topics</legend>
    <ul data-vera-part="list">
      <li><label><input type="checkbox" name="topic" value="css" checked> css</label></li>
    </ul>
    <label>Add a topic <input name="topic"></label>
  </fieldset>
</vera-tag-input>
```

- Each tag is a checkbox in your form, so the form sends one `topic` for each.
- The checkboxes are hidden, and each tag gets a remove button.
- Before the script runs, people can still uncheck a tag and type one more.

## Know how tags are added and removed

- Enter or a comma adds what was typed. Pasting "a, b, c" adds three.
- Backspace in the empty input goes to the last tag, and a second one removes it.
- The arrow keys move from tag to tag.

Leaving the field adds nothing. Text that is still in the input is sent as typed.

## Set the rules

`max` is the most tags there can be. `required` goes on `<vera-tag-input>`, not on the input. One tag is enough for it, and so is text still in the input. The same tag can't be added twice unless you write `duplicates`.

The input's own `type` and `pattern` check each tag.

```html
<vera-tag-input max="3" required separators=",; ">
  <fieldset>
    <legend>Send to</legend>
    <label>Add an address <input type="email" name="to"></label>
  </fieldset>
</vera-tag-input>
```

Each character in `separators` ends a tag. A tag that is refused stays in the input, with the reason below it.

## Know what changed

`taginputchange` comes after each change, with `tags`, `added` and `removed` in `detail`. To refuse a tag, cancel `beforetaginputadd` and say why.

```js
element.addEventListener('beforetaginputadd', (event) => {
  if (!known.has(event.detail.tag)) {
    event.detail.message = `${event.detail.tag} is not a topic`;
    event.preventDefault();
  }
});
```

## Turn it off

Write `readonly` on the input to keep the tags as they are. To send nothing at all, disable the `<fieldset>`.

It gives no suggestions. For those, use a [combobox](/docs/components/combobox).
