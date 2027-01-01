# @vera-components/checkbox

A look and a mixed state for your own `<input type="checkbox">`, by a mark on it, with no element around it. The input stays the form participant, so submit,
reset, `<fieldset disabled>`, autofill and back/forward restore are the platform's, and it works before the script runs. An on/off setting is a switch, its own
package: `@vera-components/switch`. The tag, `<vera-checkbox>`, does the same around your input.

<!-- recipe -->
```js
import '@vera-components/checkbox/plain';

document.body.innerHTML = `
  <label><input type="checkbox" data-vera-checkbox name="terms"> I accept the terms</label>
  <label><input type="checkbox" data-vera-checkbox data-vera-indeterminate name="all"> Select all</label>`;
```

## On your own input

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/checkbox/dist/vera-checkbox.css" />`, or import `@vera-components/checkbox/checkbox.css`
with a bundler. A page with no mixed box needs nothing else. The import adds mixed and the development checks. It needs no core.

| `<vera-checkbox>` | On your own input |
| --- | --- |
| the look, 24 × 24 CSS px to press | `data-vera-checkbox`, and `checkbox.css` |
| `indeterminate` | `data-vera-indeterminate`. `"false"` is not mixed, as a framework writes it |
| `shape="circle"` | `data-vera-shape="circle"` |
| `data-vera-look="none"` | the same, on the input |
| the name checked in development | the same, and a mark on something that is no checkbox is named |
| works in any shadow root | link `checkbox.css` in it; for mixed, call `adopt(root)` from the same import, once for each root |

The attribute is heard a frame after it is written or added, by the start of an animation of nothing in `checkbox.css`: an `animation` of your own on that input,
or `animation: none !important`, takes that away, and then set the property itself, `input.indeterminate = true`. A box that stands in the page at the import is mixed at once.

## The tag, `<vera-checkbox>`

What follows is of the tag. What it says of mixed, of names and of the look holds for a marked input too.

### Your input, required

There is no default render: a control made by the script would be no control before the script runs. Write the input
inside the element and label it yourself, with a wrapping `<label>`, a `<label for>`, or `<vera-field>`. In
development, a host with no checkbox input warns `checkbox-no-control`, and an input whose labels give no text warns
`checkbox-no-name` (an empty `<label>` around the input is the usual cause).

The element writes only marks onto the input (`data-vera-checkbox`) and takes them off when the input leaves it, so an
input a framework swaps is served and the old one is left as you wrote it.

**Before the script runs**, and with none, the input has its look where the mark is in the HTML and the sheet is on the page (`checkbox.css`, or the one the kit file carries). `@verajs/ssr`
writes the mark. In HTML that nothing renders, write `data-vera-checkbox` on the input yourself and leave it there: the element keeps one it finds. Mixed waits for the script.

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
- **Nothing checks the markup.** The development lines come with `@vera-components/checkbox/plain`.
- **No mixed from the look alone.** Mixed is the input's property: import `@vera-components/checkbox/plain` for it as an attribute, or set `input.indeterminate = true`.
- **The mark is yours to keep.** An input a framework swaps in needs the mark written again; the element follows a swap.

## Your own tags

`@vera-components/checkbox/element` registers nothing at import: `defineAs(tag)` registers the checkbox under a tag of
your own and returns its class.

## As one file you can edit

`@vera-components/checkbox/kit` is `<vera-checkbox>` as one readable file, `kit/vera-checkbox.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/checkbox/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/checkbox/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-checkbox>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/checkbox/behavior` and `@vera-components/checkbox/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/checkbox` or the kit file.
`./behavior` (`checkboxOptions`, `checkboxSetup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
