# @vera-components/select

VeraJS components: styled, accessible, form-associated custom elements over `@vera-hooks/listbox`.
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

Buildless-first: options can be authored in plain HTML — `<option>`, `<optgroup>`, and
`<vera-option>` for rows with markup (icons, rich descriptions), since `<option>`'s parser drops
element children on engines without the customizable-select relaxation. `selected` seeds the
value and the form-reset default. HTML seeds, the `.options` property wins.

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
renderer's modules, `@vera-hooks/listbox`) and listbox imports `@vera-hooks/light-dismiss`, so the
import map names every one of them, plus the renderer and styles the page wires:

```html
<script type="importmap">
{ "imports": {
    "@verajs/core":              "https://cdn.jsdelivr.net/npm/@verajs/core@0.5.2/dist/vera.min.js",
    "@verajs/renderer":          "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.5/dist/vera-renderer.min.js",
    "@verajs/renderer/spread":   "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.5/dist/vera-renderer-spread.min.js",
    "@verajs/renderer/keyed":    "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.5/dist/vera-renderer-keyed.min.js",
    "@verajs/renderer/slots":    "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.5/dist/vera-renderer-slots.min.js",
    "@verajs/styles":            "https://cdn.jsdelivr.net/npm/@verajs/styles@0.2.0/dist/vera-styles.min.js",
    "@vera-hooks/light-dismiss": "https://cdn.jsdelivr.net/npm/@vera-hooks/light-dismiss@0.1.1/dist/vera-light-dismiss.min.js",
    "@vera-hooks/listbox":       "https://cdn.jsdelivr.net/npm/@vera-hooks/listbox@0.1.1/dist/vera-listbox.min.js",
    "@vera-components/select":   "https://cdn.jsdelivr.net/npm/@vera-components/select@0.1.1/dist/vera-select.min.js"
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

## The styling contract

- **Works untouched**: each component carries its stylesheet; nothing to import, nothing to
  configure, and only the components you use are paid for.
- **Theme by token**: every color, radius and focus value is a semantic `--vera-*` custom property
  with a real fallback. Custom properties inherit through shadow boundaries, so one `:root` block
  themes everything; dark mode follows the page's `color-scheme` (Theming, below).
- **Override anything**: every internal node carries a `part`, so `vera-select::part(trigger)`
  reaches it in shadow mode — and in light mode (`<vera-select light>`) the same `[part="trigger"]`
  is a plain selector. Component selectors are wrapped in `:where()`, held at zero specificity:
  any rule you write wins, no `!important`.
- **Own the markup**: supply any part by slot (`<button slot="trigger" class="…">`) and it is wired
  with the same handlers and ARIA as the built-in one. Slotted content lives in your light DOM —
  your stylesheet and your Tailwind utilities style it normally, with no scanner configuration,
  because the classes are in your source.
- **State is styleable**: open/closed and the active row are `data-state`/`data-active`
  attributes, for `data-[state=open]:` -style variants.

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
