# @vera-components/switch

A switch, also called a toggle, on your own `<input type="checkbox" role="switch">`, by a mark on it, with no element around it and no script: an on/off setting that
takes effect at once. The input stays the form participant, so submit, reset, `<fieldset disabled>`, autofill and back/forward restore are the platform's. A choice that
takes effect only when its form is sent, or that can be mixed, is a checkbox: `@vera-components/checkbox`. The tag, `<vera-switch>`, does the same around your input.

<!-- recipe -->
```js
import '@vera-components/switch/plain';

document.body.innerHTML = `
  <label><input type="checkbox" role="switch" data-vera-switch name="wifi" checked> Wi-Fi</label>
  <label><input type="checkbox" role="switch" data-vera-switch name="sync"> Sync over mobile data</label>`;
```

## On your own input

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/switch/dist/vera-switch.css" />`, or import `@vera-components/switch/switch.css`
with a bundler. That and `role="switch"` are the whole switch. The import above only checks your markup in development, and does nothing in production.

| `<vera-switch>` | On your own input |
| --- | --- |
| the look, 24 × 24 CSS px to press | `data-vera-switch`, and `switch.css` |
| `role="switch"`, written for you | write it yourself |
| `data-vera-look="none"` | the same, on the input. The platform's own `switch` attribute, where the engine has it, is then yours to write |
| the name checked in development | the same, and a missing role or a mark on something that is no checkbox is named |
| works in any shadow root | link `switch.css` in it; for the checks, call `adopt(root)` from the same import |

## The tag, `<vera-switch>`

What follows is of the tag. What it says of names and of the look holds for a marked input too.

### Your input, required

There is no default render: a control made by the script would be no control before the script runs. Write the input
inside the element and label it yourself, with a wrapping `<label>`, a `<label for>`, or `<vera-field>`. In
development, a host with no checkbox input warns `switch-no-control`, and an input whose labels give no text warns
`switch-no-name` (an empty `<label>` around the input is the usual cause).

The element writes only marks onto the input (`data-vera-switch`, and the switch's semantics) and takes them off when
the input leaves it, so an input a framework swaps is served and the old one is left as you wrote it.

**Before the script runs**, and with none, the input looks like a switch and is one to a screen reader where both marks are in the HTML and the sheet is on the page (`switch.css`, or the one
the kit file carries). `@verajs/ssr` writes both. In HTML that nothing renders, write `data-vera-switch` and `role="switch"` on the input yourself and leave them there: the element keeps what it finds.

## A switch, not a checkbox

`<vera-switch>` writes `role="switch"` while its look draws the input. With `data-vera-look="none"` on the host it
uses the platform's `switch` attribute instead where the engine has it (Safari 17.4 and later today), and the role
where it does not; never both, and a `role` you wrote is kept. Under the look the platform's switch would override the
look's layout (in macOS WebKit an `input[switch]` lays out inline, so the track's size does not apply). It submits exactly as a checkbox does. Some
screen readers announce a switch as a checkbox, so its label names the setting and never changes with its state.

Written by hand, a switch is `<input type="checkbox" switch>` (the platform's, where the engine has it) or
`<input type="checkbox" role="switch">` (everywhere); the element picks between them for you.

## The look

Drawn on the input itself (`appearance: none`), from the platform's own states (`:checked`, `:disabled`,
`:focus-visible`), so it follows the input whatever changed it. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. The input's own box is a target of at least 24 × 24 CSS px at any font size (WCAG 2.2, 2.5.8): a
transparent ring around the visible track makes up the difference. The thumb moves to the inline end when on, mirrors
under `dir="rtl"`, and jumps instead of sliding under reduced motion. In forced colors every color is a system color.
`data-vera-look="none"` on the element (or the input) leaves the engine's own control; the element's is read when the
input is served, so to change it later, set it on the input.

**With no look of ours.** `import '@vera-components/switch/structure'` in place of `@vera-components/switch` registers the same element with the switch's semantics, and none of the look: until you style it the input is the engine's checkbox, with `role="switch"`, so a rule of yours may draw it (`appearance: none`). Give it your own CSS, directives and motion, or link ours: `@vera-components/switch/switch.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a size to press, once you draw it: WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.

Tokens: `--vera-accent`, `--vera-accent-fg`, `--vera-border-control`, `--vera-danger`, `--vera-focus`, `--vera-surface`.

## The look alone

The look keys on the input's own mark, so a plain input takes it with no element: write `data-vera-switch` on it,
and adopt the sheet into the document, or into a shadow root, with `adopt` from `@vera-components/switch/look`.
Importing it adopts nothing (a bundler would drop a bare import, since only the registering entry is a side effect):
call it once per root, and again does nothing. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

<!-- recipe -->
```js
import { adopt } from '@vera-components/switch/look';

adopt(document);
document.body.innerHTML = '<label><input type="checkbox" role="switch" data-vera-switch name="wifi"> Wi-Fi</label>';
const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = '<label><input type="checkbox" role="switch" data-vera-switch name="sync"> Sync over mobile data</label>';
```

What it gives up, against the element:

- **Two ways to write one switch.** Pick one per app, so its markup reads the same everywhere.
- **The semantics are yours.** Write `role="switch"`, which every engine reads; the element writes the platform's
  `switch` instead only on a host with `data-vera-look="none"` where the engine has it, never both.
- **Nothing checks the markup.** The development lines come with `@vera-components/switch/plain`.
- **The mark is yours to keep.** An input a framework swaps in needs the mark written again; the element follows a swap.

## Your own tags

`@vera-components/switch/element` registers nothing at import: `defineAs(tag)` registers the switch under a tag of your
own and returns its class.

## As one file you can edit

`@vera-components/switch/kit` is `<vera-switch>` as one readable file, `kit/vera-switch.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/switch/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/switch/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-switch>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/switch/behavior` and `@vera-components/switch/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/switch` or the kit file.
`./behavior` (`switchOptions`, `switchSetup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
