# @vera-components/button

A look by intent, fill and scale for your own `<button>` or `<a>`, a waiting state that keeps focus and refuses a second press and a second submit by every
door, and a development check of the accessible name. It is by marks on your button, with no element around it, so a submit button is still the form's
native submitter (implicit submission, `form=`, `formaction`, `event.submitter`) and a link is still a link. The tag, `<vera-button>`, does the same around your
button.

<!-- recipe -->
```js
import '@vera-components/button/plain';

document.body.innerHTML =
  '<form><button data-vera-button data-vera-variant="brand" data-vera-appearance="filled" type="submit">Save</button></form>';
```

## On your own button: `@vera-components/button/plain`

One import listens once on the document and serves every marked
button, those added later too. It needs no core, and nothing is put in your button.

```html
<link rel="stylesheet" href="/node_modules/@vera-components/button/dist/vera-button.css" />
<script type="module">
  import '@vera-components/button/plain';
</script>

<button data-vera-button data-vera-variant="brand" data-vera-appearance="filled">Save</button>
<!-- while it saves, write one attribute, and take it off again -->
<button data-vera-button data-vera-wait="Saving" data-vera-done="Saved">Save</button>
<a data-vera-button href="/next">Next</a>
```

| `<vera-button>` | On your own button |
| --- | --- |
| the look, `variant`, `appearance`, `shape` | `button.css`, with `data-vera-variant`, `data-vera-appearance`, `data-vera-shape`: the same words |
| `scale="sm"` | `data-vera-button="sm"` |
| `pending` with `pending-label="Saving"` | `data-vera-wait="Saving"`. Empty or `"true"` says "Loading"; `"false"` is not waiting, as a framework writes it |
| `done-label` | `data-vera-done` |
| `pending-mark="none"` | `data-vera-wait-mark="none"` |
| every press and submit refused while it waits; focus, width, name and `type` kept; `aria-disabled`; the wait said | the same, by the mark. A button that is waiting when it is added is refused from its first press too |
| the name checked in development | the same, and a mistyped word is named |
| works in any shadow root | call `adopt(root)`, from the same import, once for each root, and link `button.css` in it |
| `pending` as a property | write the attribute: `button.toggleAttribute('data-vera-wait', saving)` |

- The turning mark is the button's `::after` while it waits, so an `::after` of your own is not drawn meanwhile.
- The start of that mark's animation is how the wait is heard. A page that takes every animation off with `animation: none !important` still has its presses
  refused, but `aria-disabled` comes at the first refused press, and so do the words. For less motion leave that to us: under `prefers-reduced-motion: reduce` the mark pulses.
- The mark is in `button.css` too, so a button a server sends waiting turns before any script runs. Add `aria-disabled="true"` to it, which goes when the wait ends.
- An `aria-disabled` of your own that is there before a button's first wait goes with that wait: write it again after. One written later stays.
- For a look of your own, link the file all the same and write `data-vera-look="none"` on the button: the look goes, and the mark of a wait stays.

## The tag, `<vera-button>`

What follows is of the tag. What it says of a wait, of names and of the look holds for a marked button too.

### Your control, required

`<vera-button>` renders nothing of its own: write the `<button>` or `<a>` inside it. `<vera-button>Save</vera-button>`
would be no button before the script runs (not focusable, deaf to Enter, missing from the accessibility tree), so
development warns when there is no control inside. The first `<button>` or `<a>` that is not inside another custom
element is served; a framework that swaps it gets the look and the pending state moved onto the new one.

For a link, put the `href` on the `<a>`: an `href` on `<vera-button>` does nothing, and development says so.

### Options

| Attribute | Values | What it does |
| --- | --- | --- |
| `variant` | `neutral` (default), `brand`, `danger` | The intent, through tokens. |
| `appearance` | `outlined` (default), `filled`, `plain` | The fill. |
| `scale` | `sm`, `md`, `lg` | The font size in `em`; without it, the page's own size. |
| `shape` | `square`, `circle` | An icon button: equal sides, at least 24 CSS px, whatever its container stretches. |
| `pending` | boolean | The action is under way (below). |
| `pending-label` | text, default `Loading` | Said once while pending, if the wait lasts. |
| `pending-mark` | `none` | No turning mark: your label stays in sight, for one that says itself what is under way (`Removing… 40%`). |
| `done-label` | text | Said once when an announced wait ends, the button leaving the page included. |

An unknown value is ignored, never guessed. Every option is observed.

## Pending

- The control takes `aria-disabled="true"`, never `disabled`, so it keeps focus: the user is not thrown to the page
  mid-action. An `aria-disabled` you set yourself is left as yours.
- Your label stays in place, unseen, under a turning mark, so the button keeps its width and its accessible name, and
  no word is swapped for one a translator never sees. The mark is `aria-hidden`. With `pending-mark="none"` there is no mark
  and the label stays in sight; all else here stays, and it may change during the wait.
- A press is refused before your own click handler on the control runs (a link does not navigate), and so is a
  link's middle press, which would open it in a new tab. Its context menu's "Open in new tab" is the browser's, and still opens it.
- A submit whose submitter is this control is refused: a click, Enter or Space on it, Enter in a field when it is the
  form's default button, and `form.requestSubmit(button)`. Its `type` is never changed: a submit button turned
  `type="button"` while pending would stop being the default button, and Enter in a field would submit through the
  next one.
- The wait is said through `@verajs/hooks/announce`, as `<vera-spinner>`'s is: once, only if it lasts past ~150 ms, and
  `done-label` when it ends. With a `pending-label` the control has `data-vera-speaks` meanwhile, so a `<vera-spinner>` in it says nothing beside it.

## Accessible name, checked in development

The element computes your control's accessible name (from `aria-labelledby`, `aria-label`, its content including an
image's `alt` and an SVG's `<title>`, then `title`) and warns, once per cause:

- no name at all, as on an icon-only button with no label;
- an empty name from an `aria-label` or `aria-labelledby` you wrote, which replaces the content as the name;
- a name that does not contain the visible text, so a speech-input user who says what they see cannot press it.

Production builds carry none of this.

## Look

- The host is `display: contents`, so your control is the box: a grid cell, `width: 100%` and a flex gap apply to the
  button itself. A `hidden` host stays hidden.
- Every box is at least 24 × 24 CSS px, and at least `2.25em` high (36px on a 16px page), so a smaller `height` of yours
  changes nothing by itself: write `min-block-size: 24px` beside it. Under forced colors the boundary and the focus ring use system colors; under
  `prefers-reduced-motion: reduce` the pending mark pulses slowly instead of turning.
- **A toggle** is a button with `aria-pressed` (or `role="radio"` with `aria-checked`), which you write and change. A filled one is soft while it is `"false"` and has its full color while it is
  `"true"`; an outlined or plain one gets a light tint and a full edge while it is on. Under forced colors one that is on is filled with `Highlight`. Its size stays the same.
- Tokens, the shared set every Vera component reads: `--vera-fg`, `--vera-surface`, `--vera-accent`,
  `--vera-accent-fg`, `--vera-danger`, `--vera-radius`, `--vera-focus`. Each has a light and a dark default
  (`light-dark()`), so set `color-scheme` on your page for the dark one. A filled button hovers at 94% of its intent, any other with a tint of 8%: more would take the default brand's words under 4.5 to 1 in light.
- The rules are adopted by the element itself, so the look is there whether or not the app wired `@verajs/styles`.
  Every rule is keyed on marks written onto your control, never the tag, so `defineAs('my-button')` looks the same.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.
- `data-vera-look="none"` on the host or on the control drops the look. Pending still draws its mark and hides the label under it;
  `pending-mark="none"` turns both off.
- **With no look of ours.** `import '@vera-components/button/structure'` in place of `@vera-components/button` registers the same element with the pending state, its mark and what is said, and none of the look. The variant, the appearance, the scale and the shape are still written on your control, for rules of your own (`custom-elements.json` lists them). Give it your own CSS, directives and motion, or link ours: `@vera-components/button/button.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. A `display` of your own on something the element hides shows it: add `:not([hidden])`. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.

## Before the script runs

Your control is already a working button or link: it can be focused, pressed and submitted before `<vera-button>` is
defined, and with no script at all.

**Its look comes with it where the mark is in the HTML.** The sheet, `button.css` or the one the kit file carries, dresses the `<button>` or `<a>` that has `data-vera-button`.
`@verajs/ssr` writes it, with the variant, appearance, scale and shape the tag says; `pending` waits for the script. In HTML that nothing renders, write it yourself and leave it there:

```html
<vera-button variant="brand"><button type="button" data-vera-button data-vera-variant="brand">Save</button></vera-button>
```

The element keeps a bare `data-vera-button` as it is. A mark that says what the tag says follows the tag from then on.

## Icon buttons

`shape="square"` or `"circle"` around a button with only an icon. It needs a name, and development warns without one. With
`@vera-components/tooltip`, one text is both its name and its tooltip:

```html
<vera-button shape="square" appearance="plain">
  <button type="button" aria-labelledby="del"><svg aria-hidden="true" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l10 10M13 3L3 13" /></svg></button>
</vera-button>
<span id="del" data-vera-tooltip popover="manual">Delete</span>
```

## As one file you can edit

`@vera-components/button/kit` is `<vera-button>` as one readable file, `kit/vera-button.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/button/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/button/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-button>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/button/behavior` and `@vera-components/button/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/button` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
