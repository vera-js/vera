# @vera-components/checkbox

`<vera-checkbox>`: a checkbox around your own `<input type="checkbox">`. The input stays the form participant, so
submit, reset, `<fieldset disabled>`, autofill and back/forward restore are the platform's, and it works before the
script runs. Private until launch. An on/off setting is a switch, its own package: `@vera-components/switch`.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/checkbox';

wire([renderer]);
document.body.innerHTML = `
  <vera-checkbox><label><input type="checkbox" name="terms"> I accept the terms</label></vera-checkbox>
  <vera-checkbox indeterminate><label><input type="checkbox" name="all"> Select all</label></vera-checkbox>`;
```

## Your input, required

There is no default render: a control made by the script would be no control before the script runs. Write the input
inside the element and label it yourself, with a wrapping `<label>`, a `<label for>`, or `<vera-field>`. In
development, a host with no checkbox input warns `checkbox-no-control`, and an input whose labels give no text warns
`checkbox-no-name` (an empty `<label>` around the input is the usual cause).

The element writes only marks onto the input (`data-vera-checkbox`) and takes them off when the input leaves it, so an
input a framework swaps is served and the old one is left as you wrote it.

## Mixed

`indeterminate` on `<vera-checkbox>` sets the input's `indeterminate` property, which has no attribute of its own. A
click on a mixed box is the platform's: it clears mixed and flips `checked`, and the attribute goes with it. A click
that a listener cancels keeps both, as the platform restores them. What mixed means next (a parent of several boxes)
is yours.

## The look

Drawn on the input itself (`appearance: none`), from the platform's own states (`:checked`, `:indeterminate`,
`:disabled`, `:focus-visible`), so it follows the input whatever changed it. Every selector is zero specificity, so
any rule of yours wins. The input's own box is a target of at least 24 × 24 CSS px at any font size (WCAG 2.2, 2.5.8):
a transparent ring around the visible box makes up the difference. In forced colors every color is a system color.
`data-vera-look="none"` on the element (or the input) leaves the engine's own control; the element's is read when the
input is served, so to change it later, set it on the input.

Tokens: `--vera-accent`, `--vera-accent-fg`, `--vera-border-control`, `--vera-danger`, `--vera-focus`, `--vera-hover`,
`--vera-surface`.

## Your own tags

`@vera-components/checkbox/element` registers nothing at import: `defineAs(tag)` registers the checkbox under a tag of
your own and returns its class.
