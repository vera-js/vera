---
title: Checkbox
entry-id: veracheckb
entry-type: component
status: published
summary: A yes or no choice, sent with its form.
package: checkbox
---
## Write it

Put your own checkbox and its label inside `<vera-checkbox>`.

```html
<vera-checkbox><label><input type="checkbox" name="terms"> I accept the terms</label></vera-checkbox>
```

- The input is yours, so submit, reset, `checked` and `disabled` work as they do on any checkbox.
- It works before the script runs.
- A press on the label's text counts too.

For a setting that takes effect at once, use a [switch](/docs/components/switch).

## Show that only some are chosen

`indeterminate` draws a dash. Use it for a "Select all" box when only part of the list is chosen.

```html
<vera-checkbox indeterminate><label><input type="checkbox" name="all"> Select all</label></vera-checkbox>
```

A press clears the dash, changes the box, and removes `indeterminate` for you. Checking the other boxes is up to your code.

## Make it round

```html
<vera-checkbox shape="circle"><label><input type="checkbox" name="a"> Round</label></vera-checkbox>
```

Keep the input directly inside its `<label>`, as here. The round shape doesn't reach an input nested deeper.

## Keep the browser's own checkbox

Add `data-vera-look="none"` to `<vera-checkbox>`. The behavior stays and the look goes.

## Use only the look

You can style a plain checkbox with no element around it. Mark the input, and call `adopt` once.

```js
import { adopt } from '@vera-components/checkbox/look';

adopt(document);
document.body.innerHTML = '<label><input type="checkbox" data-vera-checkbox name="terms"> I accept the terms</label>';
```

There is no `indeterminate` attribute this way. Set the input's own `indeterminate` property in your code.
