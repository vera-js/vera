# @vera-components/input

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 3369a20: `<vera-input type="email" name="e" />` in JSX rendered a plain text input with no name, so the form never sent it: `name`, `type`, `value`, `placeholder` and `autocomplete` were read only as attributes, once. `name`, `type`, `placeholder` and `autocomplete` are now properties too, and the input the element renders follows them when they change (an `<input>` you wrote yourself is never written with them). `el.value` is new: the current text of the input inside, yours or the rendered one, read and written as on a plain input, with no event. The `value` attribute, or a `value` given before the element is first drawn, is the rendered input's default text, which a form reset returns to. The development warning `input-host-changed` is gone with what it warned about.
- 19907fe: `shortcut="/"` (or `"Mod+K"`) on `<vera-input>` moves focus to the input at that key, never while somebody types elsewhere and never where the input can take no focus. A `<kbd data-vera-part="shortcut" hidden>` of yours inside it shows the key. The README has a recipe for a new password's strength, from your page's own check.
- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
