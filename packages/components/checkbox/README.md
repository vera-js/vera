# @vera-components/checkbox

`<vera-checkbox>`: a checkbox around your own `<input type="checkbox">`. The input stays the form participant, so
submit, reset, `<fieldset disabled>`, autofill and back/forward restore are the platform's, and it works before the
script runs. An on/off setting is a switch, its own package: `@vera-components/switch`.

<!-- recipe -->
```js
import '@vera-components/checkbox';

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
`:disabled`, `:focus-visible`), so it follows the input whatever changed it. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. The input's own box is a target of at least 24 × 24 CSS px at any font size (WCAG 2.2, 2.5.8):
a transparent ring around the visible box makes up the difference. In forced colors every color is a system color.
`data-vera-look="none"` on the element (or the input) leaves the engine's own control; the element's is read when the
input is served, so to change it later, set it on the input.

Checking a box draws its check in, each stroke from its own end, in .2s; unchecking clears it at once, and a box
checked when the page loads is drawn already. Under reduced motion the check appears at once. `shape="circle"` on the
element rounds the box to a circle (CSS alone reads it, so it is not observed; changing it restyles at once).

Tokens: `--vera-accent`, `--vera-accent-fg`, `--vera-border-control`, `--vera-danger`, `--vera-focus`, `--vera-hover`,
`--vera-surface`.

**With no look of ours.** `import '@vera-components/checkbox/structure'` in place of `@vera-components/checkbox` registers the same element with the mixed state, and none of the look: the box is the engine's own until a rule of yours draws it (`appearance: none`, then `:checked` and `:indeterminate`). Give it your own CSS, directives and motion, or link ours: `@vera-components/checkbox/checkbox.css`, which dresses a plain marked input too. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a size to press, once you draw it: WCAG asks for 24 × 24 CSS px, or room around it. A mark that holds under forced colors, which take a background image away, and an edge: `border: 1px solid transparent` is enough for that one. The edge of a box that is refused: `:user-invalid` and `[aria-invalid="true"]` on the input.

## The look alone

The look keys on the input's own mark, so a plain input takes it with no element: write `data-vera-checkbox` on it,
and adopt the sheet into the document, or into a shadow root, with `adopt` from `@vera-components/checkbox/look`.
Importing it adopts nothing (a bundler would drop a bare import, since only the registering entry is a side effect):
call it once per root, and again does nothing. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. `shape="circle"` goes on the input itself.

<!-- recipe -->
```js
import { adopt } from '@vera-components/checkbox/look';

adopt(document);
document.body.innerHTML = '<label><input type="checkbox" data-vera-checkbox name="terms"> I accept the terms</label>';
const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = '<label><input type="checkbox" data-vera-checkbox name="news"> Email me the newsletter</label>';
```

What it gives up, against the element:

- **Two ways to write one checkbox.** Pick one per app, so its markup reads the same everywhere.
- **Nothing checks the markup.** There is no development line for an input with no label or a box with no input; the
  element's `checkbox-no-control` and `checkbox-no-name` come only with the element.
- **No mixed without script.** There is no `indeterminate` attribute: mixed is the input's property, so the dash needs
  your own `input.indeterminate = true`, and what a click on a mixed box means is yours to follow.
- **The mark is yours to keep.** An input a framework swaps in needs the mark written again; the element follows a swap.

## Your own tags

`@vera-components/checkbox/element` registers nothing at import: `defineAs(tag)` registers the checkbox under a tag of
your own and returns its class.
