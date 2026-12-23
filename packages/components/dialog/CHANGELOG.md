# @vera-components/dialog

## 0.1.1

### Patch Changes

- 49c790e: `confirm({ title, body, confirmLabel, cancelLabel, danger, signal, parent })`, from the new entry `@vera-components/dialog/confirm`, asks in a `<vera-dialog>` of its own and answers with a promise of true or false. A dangerous question starts on its cancel button.
- ab181f0: The README's way to bind `open` opened the dialog when the value was `false`: it now shows the forms that work, `?open=${isOpen}` in a template and `open={isOpen ? '' : null}` in JSX.
- b2cb982: A centered dialog stays in the middle on a page whose reset takes every margin away (`* { margin: 0 }`, Tailwind's among them); it opened in the top left corner.
- d6d252a: `dismiss="none"`: Escape does not close the dialog, however often it is pressed; the page does, or a button in it.
- e7ad9c4: A part with `hidden` set is hidden. The sheet's own display had kept these on the page: a chip group and its list, a list of tabs, a pagination's form, a summary, an avatar's picture and a dialog's handle.
- 92d5dc6: A `<dialog>`, or a tree's list, that comes after the element is served. It was looked for once, as the element was set up.
