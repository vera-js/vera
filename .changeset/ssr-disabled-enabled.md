---
'@verajs/ssr': patch
---

The server's selector matcher answers `:disabled` and `:enabled` (and `:not(:disabled)`), so a render that queries a form's disabled controls no longer throws. It follows HTML's "actually disabled": a control's own `disabled`, a disabled `<fieldset>` around it outside that fieldset's first `<legend>`, an `<option>` under its nearest disabled `<optgroup>` within its `<select>`, and a form-associated custom element once upgraded. Where browsers split (an option or optgroup inside a select under a disabled fieldset), it follows the spec, as Firefox does. One difference from browsers is named in the README: an element parsed while its tag was undefined and later defined counts as upgraded on the server, which cannot know the define order.
