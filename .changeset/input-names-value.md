---
'@vera-components/input': patch
---

`<vera-input type="email" name="e" />` in JSX rendered a plain text input with no name, so the form never sent it: `name`, `type`, `value`, `placeholder` and `autocomplete` were read only as attributes, once. `name`, `type`, `placeholder` and `autocomplete` are now properties too, and the input the element renders follows them when they change (an `<input>` you wrote yourself is never written with them). `el.value` is new: the current text of the input inside, yours or the rendered one, read and written as on a plain input, with no event. The `value` attribute, or a `value` given before the element is first drawn, is the rendered input's default text, which a form reset returns to. The development warning `input-host-changed` is gone with what it warned about.
