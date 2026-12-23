---
title: Switch
entry-id: veraswitch
entry-type: component
status: published
summary: An on or off setting that takes effect at once.
package: switch
---
## Write it

Put your own checkbox and its label inside `<vera-switch>`.

```html
<vera-switch><label><input type="checkbox" name="wifi" checked> Wi-Fi</label></vera-switch>
```

- `checked` means on.
- A press, or Space, changes it. Listen for `change` on the input and save the setting there.
- The input is yours, so it works before the script runs, and a form sends it as a checkbox.

## Choose between a switch and a checkbox

Use a switch when the change takes effect at once. Use a [checkbox](/docs/components/checkbox) when it takes effect only after the form is sent, or when a choice can be partly on.

## Name the setting, not its state

Keep the label the same whether the switch is on or off. Write "Wi-Fi", not "Turn Wi-Fi on". A screen reader says the state by itself.

## Keep the browser's own control

```html
<vera-switch data-vera-look="none"><label><input type="checkbox" checked> The platform's control</label></vera-switch>
```

In a browser with a native switch, such as Safari 17.4, you get that one. In others it looks like a checkbox, and a screen reader is still told that it is a switch.

## Use only the look

You can style a plain checkbox as a switch with no element around it. Mark the input, write `role="switch"` yourself, and call `adopt` once.

```js
import { adopt } from '@vera-components/switch/look';

adopt(document);
document.body.innerHTML = '<label><input type="checkbox" role="switch" data-vera-switch name="wifi"> Wi-Fi</label>';
```
