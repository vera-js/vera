# @vera-components/select

VeraJS components: styled, accessible, form-associated custom elements over `@verajs/hooks/selectable`.
Shadow DOM by default, light DOM by attribute, restylable without a fight.

> **0.x: the API is still settling.** The surface contract ships as `custom-elements.json`,
> generated from each component's declared surface and enforced by the gate — an API change
> without its manifest diff refuses to land.

```sh
npm install @vera-components/select @verajs/core @verajs/renderer @verajs/styles
```

```js
import '@vera-components/select';          // registers <vera-select>
```

When any text is allowed and the options only help to write it, use `<vera-combobox>`: there what is submitted is the text.

Buildless-first: options can be authored in plain HTML — `<option>`, `<optgroup>`, and
`<vera-option>` for rows with markup (icons, rich descriptions), since `<option>`'s parser drops
element children on engines without the customizable-select relaxation. `selected` seeds the
value and the form-reset default. HTML seeds, the `.options` property wins. Where no option is `selected`, a form's reset goes
back to the value the select was first drawn with: `value="a"` in HTML or JSX, or `select.value = 'a'` before you append it. A value written later is not a default.

Options may come into a select already in the page, all at once or one by one: they are read as those drawn with it are, `selected` too, unless
the user or the page has chosen by then. With `light` the markup is read once, as the element comes into the page: give later ones by `.options`.

An option may have an empty value, as "None" often does, and `select.value = ''` chooses it. Where no option has it, `''` chooses
nothing until one that has it comes; `null` always chooses nothing. As in a native select, `required` asks for another where the
empty one is the first.

```html
<vera-select name="flavor">
  <optgroup label="Classics"><option value="vanilla" selected>Vanilla</option></optgroup>
  <vera-option value="pistachio"><svg slot="icon">…</svg> Pistachio</vera-option>
</vera-select>
```

```js
import { VeraSelect } from '@vera-components/select/elements';  // classes only — you control registration
```

A whole page, from wiring to a working field:

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';

wire([renderer, styles]); // select carries its own stylesheet, which styles adopts
document.body.innerHTML = `
  <form>
    <vera-select name="flavor">
      <option value="vanilla" selected>Vanilla</option>
      <option value="pistachio">Pistachio</option>
    </vera-select>
  </form>`;
```

The same page from a CDN, no build. Select imports five packages by name (core, three of the
renderer's modules, `@verajs/hooks/selectable`) and that hook imports `@verajs/hooks/light-dismiss`, so the
import map names every one of them, plus the renderer and styles the page wires. Select 0.1.1 and older load two
hook packages of their own instead: a page moving from one swaps those two lines for the `@verajs/hooks` lines here.

```html
<script type="importmap">
{ "imports": {
    "@verajs/core":              "https://cdn.jsdelivr.net/npm/@verajs/core@0.5.5/dist/vera.min.js",
    "@verajs/renderer":          "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.9/dist/vera-renderer.min.js",
    "@verajs/renderer/spread":   "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.9/dist/vera-renderer-spread.min.js",
    "@verajs/renderer/keyed":    "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.9/dist/vera-renderer-keyed.min.js",
    "@verajs/renderer/slots":    "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.9/dist/vera-renderer-slots.min.js",
    "@verajs/styles":            "https://cdn.jsdelivr.net/npm/@verajs/styles@0.2.4/dist/vera-styles.min.js",
    "@verajs/hooks/light-dismiss": "https://cdn.jsdelivr.net/npm/@verajs/hooks@0.2.6/dist/vera-hooks-light-dismiss.min.js",
    "@verajs/hooks/selectable":  "https://cdn.jsdelivr.net/npm/@verajs/hooks@0.2.6/dist/vera-hooks-selectable.min.js",
    "@vera-components/select":   "https://cdn.jsdelivr.net/npm/@vera-components/select@0.2.9/dist/vera-select.min.js",
    "@vera-components/select/window": "https://cdn.jsdelivr.net/npm/@vera-components/select@0.2.9/dist/vera-select-window.min.js"
} }
</script>

<form>
  <vera-select name="flavor">
    <option value="vanilla" selected>Vanilla</option>
    <option value="pistachio">Pistachio</option>
  </vera-select>
</form>

<script type="module">
  import { wire } from '@verajs/core';
  import { renderer } from '@verajs/renderer';
  import { styles } from '@verajs/styles';

  wire([renderer, styles]);
  await import('@vera-components/select'); // after wire(): a static import is hoisted above it
</script>
```

The select is loaded by `await import()` because importing it defines `<vera-select>`, and a
component defined before `wire([renderer])` draws nothing (core warns once, `no-renderer`). A static
`import` runs before every line of its module, `wire()` included.

**A light select (`<vera-select light>`) on a page with cascade layers** (Tailwind v4 has them): say where `vera` goes,
in your CSS, before the framework's import. Without it development warns (`layer-order`), and the component's defaults
outrank your utilities. `@verajs/styles`' README has the whole story; a select in its shadow root needs none of this.

```css
@layer theme, base, vera, components, utilities;
@import "tailwindcss";
```

## A long list

Past 200 options, a select draws only the rows in view, with about a view's height of rows above and below. Empty space
as tall as the other rows keeps the scrollbar true. Nothing changes in how you use it, and a list of 200 or fewer is drawn
as before.

- **Loaded when needed:** the code for it, `@vera-components/select/window`, is fetched when a select's options first pass
  200, before it opens. A bundler makes it a chunk of its own. On a CDN page, add it to the import map beside the select.
  Where it cannot load, the select draws every option and says so once, with the code `select-window-failed`.
- **The count is the whole list's:** a search that narrows 1,500 options to 30 keeps drawing the same way, and clearing it
  draws the same list.
- **Readers hear the place:** each drawn option says where it sits in its set, "37 of 1,500", counted within its group in a
  grouped list. The active option is always drawn, so `aria-activedescendant` always names one.
- **The view stays still** while rows above it change height, as font previews do when their faces load, and while
  options are added at the end, as a list that loads more does. When the options above it change (a new search, options
  replaced or added above), the list starts again at its top.

## A select of fonts

`@vera-components/select/fonts` adds a preview to each option. The option's value is the whole stack, as it goes into CSS; its label is the plain name, in
your page's own font, so a symbol font can still be read, and a screen reader hears the name alone.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import { fontOptions } from '@vera-components/select/fonts';

wire([renderer, styles]);
document.body.innerHTML = `
  <vera-select name="heading-font" searchable aria-label="Heading font">
    <option value='"Inter", sans-serif' selected>Inter</option>
    <option value="Georgia, serif">Georgia</option>
  </vera-select>`;
const select = document.querySelector('vera-select');
select.options = fontOptions(select.options);
```

- **The fonts are yours:** declared in your page with `@font-face`, or on the reader's computer. Nothing is asked of a font service.
- **A font is loaded once its row is in sight** in the open menu. The whole file is then fetched; `preview: (option) => '"Inter Names"'` draws it in a small subset you made,
  and null leaves the preview out. An option with an `iconAfter` keeps it, an image of the name for one. So does one that
  has a preview of ours: to change `sample` or `preview`, start from your own options again.
- **A font that does not load** (its file is missing, or the network failed) is not shown in another font under its
  name: its preview is dimmed and marked `data-font="failed"`, and its name stays. Set `--vera-select-font-failed-opacity`
  on the select, or on `:root`, to dim it more, less or not at all (0.5 when unset). A font of the computer's, which your
  page declares no file for, is drawn as the computer has it and never marked.
- **`sample`** is the preview's text, the same for all. Without it, the font's name.
- **A saved font that is no longer offered:** `fontOptions(options, { value: saved })`, then `select.value = saved`. It is added first, as "Not available here" (`missing`), and
  never swapped for another.
- **Applying it:** `target.style.setProperty('font-family', select.value)`. Set it so, never by writing a string of CSS.
- **`quoteFamily(name)`** writes a family's name as CSS takes it, `Micro 5` or a real family called `serif`; **`firstFamily(stack)`** reads the first one back.
- **Kinds** (serif, sans-serif, monospace, by hand) are groups: write them as `<optgroup label="Serif">`; `fontOptions` keeps each option's group.
- **Not here:** weights and styles (other controls of yours), trying a font out as the arrows move, the fonts of the computer. The browser rows run on Playwright's Chromium, Firefox and WebKit, on Windows.

## A label

`<label for>` its id, or a `<label>` around it. A press on the label's words focuses the trigger and does not open the list, as with a native select.

## A hint and an error

`aria-describedby` and `aria-invalid` on the element are said by its trigger, where the focus is. The hint's text is read as it
is at the time. It needs an engine with element references (Chrome and Edge 135, Firefox 136, Safari 16.4). A trigger you slot in
carries its own.

```html
<vera-select aria-label="City" aria-describedby="city-hint" aria-invalid="true">…</vera-select>
<p id="city-hint">Choose a city</p>
```

## The styling contract

- **Works untouched**: each component carries its stylesheet; nothing to import, nothing to
  configure, and only the components you use are paid for.
- **Theme by token**: every color, radius and focus value is a semantic `--vera-*` custom property
  with a real fallback. Custom properties inherit through shadow boundaries, so one `:root` block
  themes everything; dark mode follows the page's `color-scheme` (Theming, below).
- **The closed field is at least `2.25em` high** (36px on a 16px page): for a lower one write
  `vera-select::part(trigger) { min-block-size: 24px }`, not a `height` alone.
- **Override anything**: every internal node carries a `part`, so `vera-select::part(trigger)`
  reaches it in shadow mode — and in light mode (`<vera-select light>`) the same `[part="trigger"]`
  is a plain selector. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.
- **Own the markup**: supply any part by slot (`<button slot="trigger" class="…">`) and it is wired
  with the same handlers and ARIA as the built-in one. Slotted content lives in your light DOM —
  your stylesheet and your Tailwind utilities style it normally, with no scanner configuration,
  because the classes are in your source.
- **State is styleable** with `light` (`::part()` takes no attribute after it): open/closed and the active row are `data-state`/`data-active`
  attributes, for `data-[state=open]:` -style variants.

## Its width

It is as wide as its place. `<vera-select sizing="options">` is as wide as its longest choice, as a native `<select>` is, so it stands in a toolbar or a line of text and keeps its width when another
is chosen. The three labels with the most letters are measured, and the placeholder: a label with fewer letters that is still drawn wider than those widens it while it is chosen. An icon is not counted, so give a
select whose options have one a `min-inline-size`. Options that come later change it, and a `max-inline-size` of yours holds. A trigger or a value of your own keeps its own width, and a `multi` select is as wide as its place.

## Typing on the closed select

A letter typed on a closed select opens it. With a search line (`searchable`, `creatable`, `remote` or a `search` slot of yours) the letter is
the first of the search's text, so "lis" typed at once searches for "lis". Without one the letters move the highlight to the option that begins with
them, as in a native `<select>`. Space, Enter and the up and down arrows open it and type nothing.

The search line is an `<input part="search">`, there only while something is searched. With `light` it is in your page, so a script that looks for
the inputs of a form finds it too.

## The focus after a choice

It goes back to the trigger from the list, from nowhere, and from a box around the select, where Safari leaves it for a button pressed. A `change` listener of yours that moves it, to the next field for one, keeps it there,
and so does a field that had it all along, as where a script or a shortcut opened the list. To send it to a box around the select on purpose, wait a microtask (`queueMicrotask`) in the listener.
With `multi` the list stays open and the focus with it.

## The select's surface

The full contract — every attribute, property, event, slot, part, state and token — lives in
`custom-elements.json`, generated from the declared surface and drift-checked by the gate. This
README deliberately does not enumerate it: a hand-copied list is how docs rot (this one had
already drifted three attributes behind when the rule was adopted). Broad strokes: HTML or
property options; string value model with `selectedOptions`; searchable/creatable/remote/clearable;
form-associated with real validity; every user-facing string an attribute; `beforetoggle`/`toggle`
with veto; top-layer menu where the engine has anchor positioning.

Two library versions on one page warn instead of silently forking — and `@vera-components/select/elements`
exists for the page that must control registration itself.

**Theming.** `<vera-select>`'s look reads the same `--vera-*` tokens every Vera component reads (`--vera-accent`,
`--vera-radius`, `--vera-surface`, `--vera-fg` and the rest its `custom-elements.json` lists), so one `:root` block
restyles every component on the page. Dark mode follows the page: with `color-scheme: light dark` on `:root` the
defaults switch with the system, and with no `color-scheme` they are the light ones. The look's floor is the engines
with CSS `light-dark()` (Chromium 123, Firefox 120, Safari 17.5); the behavior works below it.

## As one file you can edit

`@vera-components/select/kit` is `<vera-select>` as one readable file, `kit/vera-select.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/select/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/select/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-select>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/light-dismiss`, `@verajs/hooks/selectable`, `@verajs/renderer`, `@verajs/renderer/keyed`, `@verajs/renderer/slots`, `@verajs/renderer/spread`, `@verajs/styles`, `@vera-components/select/behavior`, `@vera-components/select/kit` and `@vera-components/select/window`.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/select` or the kit file.
`./behavior` (`VeraSelect`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
