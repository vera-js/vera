# @vera-components/spinner

Shows that something is busy: a turning arc on your own empty element, by a mark on it, whose words a screen reader hears once, through the document's one polite live
region (`@verajs/hooks/announce`), when the wait lasts past a short settle window. A fast load says nothing. The tag, `<vera-spinner>`, does the same.

<!-- recipe -->
```js
import '@vera-components/spinner/plain';

document.body.innerHTML = '<span data-vera-spinner data-vera-wait="Loading results" data-vera-done="Results loaded"></span>';
```

Use `<progress>` instead when you know how far along the work is: it says how much is done, and it needs no script.

## On your own element

The arc is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/spinner/dist/vera-spinner.css" />`, or import `@vera-components/spinner/spinner.css`
with a bundler. It turns before any script runs, one a server sends too. The import says the words, and needs no core. Write the mark on an empty element.

| `<vera-spinner>` | On your own element |
| --- | --- |
| the arc and its tokens | `data-vera-spinner`, and `spinner.css` |
| `label` | `data-vera-wait="Loading results"`. Empty or `"true"` says "Loading"; `"false"` says nothing, as a framework writes it |
| `done-label` | `data-vera-done` |
| `show-label` | write the words beside it: `<span data-vera-spinner data-vera-wait="Loading"></span> Loading` |
| `data-vera-look="none"` | the same: no arc, and its words are said |
| one with no words and no busy owner is named in development | the same |
| works in any shadow root | link `spinner.css` in it, and call `adopt(root)` from the same import, once for each root |

A spinner is heard by the start of its own animation in `spinner.css`, so one that is hidden when it is added is heard when it is shown. An `animation` of your own on it, or
`animation: none !important`, takes its words away: say them yourself then. For less motion leave that to us, as below.

## The tag, `<vera-spinner>`

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/spinner';

wire([renderer]);
document.body.innerHTML = '<vera-spinner label="Loading results" done-label="Results loaded"></vera-spinner>';
```

This element draws, so it needs the renderer. Where `<vera-spinner>` is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

## What a screen reader hears

For either form; the marked element's words are its `label` and `done-label` here.

- **`label`, once, about 150 ms after the spinner connects**, if it is still connected then. A spinner removed inside
  that window says nothing, so a quick load never interrupts anyone.
- **One load per label.** Spinners with the same label are one load: twenty rows that start loading together say
  "Loading" once, and so does a framework that replaces its spinner with a new element on every render. The load ends
  a settle window after the last spinner with that label leaves; one still on the page anywhere keeps the label's load
  running, so a second "Loading" elsewhere stays silent ("still loading" is true). Give two loads different labels to
  hear both. Under a renderer scheduler that runs effects late (`frameBudget`, a long task), a replacement
  arriving more than a settle window after the spinner it replaces is a new load: the done label, then the label again.
- **`done-label`, once, when the load ends**, and only if its label was said. When spinners of one label give
  different done labels, the first one given is said.
- **Nothing inside an `aria-busy="true"` owner** (any ancestor, across shadow roots), read when the window closes: the
  owner speaks for what is busy inside it. An owner that says nothing itself (a grid or feed marked busy) leaves the
  load unspoken, so give such an owner its own announcement, or leave `aria-busy` off and let the spinner speak.
- **Nothing inside an element with `data-vera-speaks`**, which says its wait itself. A pending `<vera-button>` with a `pending-label` has it on its control. With no `pending-label` the button says "Loading",
  and a spinner that has a `label` says its own as well.
- The host never takes `role="status"`: a live region inserted with its text already inside is spoken inconsistently.
- **Development warns** (`spinner-silent`) when a spinner has no words and no busy owner, a waiting button and a pending `<vera-button>` included, once the settle window has
  passed.

On the server, and before script runs, nothing is announced: the busy state is visual only until the element connects.

## Look

- The arc is `1em` square and takes `currentColor`, so it fits beside text and inside a button. Its rule is adopted
  by the element itself, so it draws whether or not the app wired `@verajs/styles`.
- Tokens: `--vera-spinner-size`, `--vera-spinner-width` (the stroke), `--vera-spinner-color` (the turning segment),
  `--vera-spinner-track` (the rest of the ring), `--vera-spinner-speed` (one turn, `.8s` by default; the reduced-motion
  pulse keeps its own slow pace).
- `show-label` also shows the label, as plain text after the arc.
- Under `prefers-reduced-motion: reduce` the arc pulses slowly instead of turning, so "busy" stays visible. In forced
  colors it keeps two system colors, so it is still seen to move.
- `data-vera-look="none"` on the host or on a part drops our look; the parts stay.
- Every rule is keyed on the parts, never the tag, so `defineAs('my-spinner')` draws the same.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.

## Parts

`arc` (`aria-hidden`) and `label` (only with `show-label` and a label), each as `data-vera-part`. Each also carries
`data-vera-spinner`, and our rules ask for it, so another component's part with the same name never gets the
spinner's look; style a part by its `data-vera-part` as usual.

## Before script runs

A server-rendered spinner turns before any script: the server returns the arc's rule in its `styles`. On a page with
no server markup, link `@vera-components/spinner/preupgrade.css` and an empty `<vera-spinner>` turns until the
element is defined (in `@layer vera`, so your CSS wins). It is keyed on the default tag; under `defineAs('my-spinner')`,
write the same rule for your tag. Nothing is announced until script runs.

## As one file you can edit

`@vera-components/spinner/kit` is `<vera-spinner>` as one readable file, `kit/vera-spinner.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/spinner/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/spinner/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-spinner>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/spinner/behavior` and `@vera-components/spinner/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/spinner` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
