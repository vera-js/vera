---
title: Dialog
entry-id: veradialog
entry-type: component
status: published
summary: A window over the page that asks for one thing.
package: dialog
demo: dialog
---
## Write it

Put your own `<dialog>` inside `<vera-dialog>`, with a button marked `slot="trigger"` to open it.

```html
<vera-dialog>
  <button slot="trigger">Edit profile</button>
  <dialog>
    <h2>Edit profile</h2>
    <form method="dialog">
      <label>Name <input name="name" autofocus></label>
      <button value="cancel" formnovalidate>Cancel</button>
      <button value="save">Save</button>
    </form>
  </dialog>
</vera-dialog>
```

- The heading becomes the dialog's name for a screen reader.
- `autofocus` says where typing begins.
- A button in `<form method="dialog">` closes it. The dialog's `returnValue` is then that button's `value`.

## Open it from your code

Set `open` on `<vera-dialog>`, and remove it to close.

```js
const dialog = document.querySelector('vera-dialog');
dialog.toggleAttribute('open', true);
```

When someone closes it, `open` is removed for you. Listen for `close` on the `<dialog>` to know.

## Ask before closing

Escape and a press outside send `cancel` first. Stop it to keep the dialog open.

```js
dialog.querySelector('dialog').addEventListener('cancel', (event) => {
  if (hasUnsavedChanges()) event.preventDefault();
});
```

A form that is sent closes the dialog without `cancel`, so listen for `submit` as well. A second Escape in a row always closes it: that is the browser's own rule.

## Close it with a press outside

Add `dismiss="outside"`. Dragging out of a text field doesn't count as a press outside.

## Make it a drawer

`placement` puts it at an edge of the window: `end`, `start`, `top` or `bottom`. On a small screen, `placement-narrow` takes over.

```html
<vera-dialog placement="end" placement-narrow="bottom">…</vera-dialog>
```

## Keep the page in use

`nonmodal` opens it beside the page, for details or help. The page still scrolls, and Tab goes on into it.
