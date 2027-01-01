# @vera-components/textarea

`[data-vera-textarea]`: a look for the `<textarea>` you write, with no element of its own.

```html
<label for="notes">Notes</label>
<textarea id="notes" name="notes" rows="4" data-vera-textarea data-vera-autosize></textarea>
<script type="module">import '@vera-components/textarea';</script>
```

- **Your textarea stays the form's.** Nothing wraps or replaces it, so `name`, reset, restore, constraint validation,
  `readonly`, `dirname`, autofill and `<fieldset disabled>` are all the browser's own.
- **A server-rendered or static page links the sheet in its head**, so the first paint already has the look and the
  auto-grown height: `<link rel="stylesheet" href="…/@vera-components/textarea/dist/vera-textarea.css">` (or
  `import '@vera-components/textarea/textarea.css'` in a bundler). A module runs after the first paint, so without the
  link a served autosize textarea paints at its unstyled height and then jumps. The file is the same text the module
  adopts, so linking it and importing the module together changes nothing.
- **Importing the package adopts the look once into the document.** A textarea in a shadow root gets it from
  `adopt(root)`, once however often it is called. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. On a server, with no document, the import does nothing.
- **Input's family:** the same border, radius, surface, text and focus ring as `<vera-input>`, the same red edge on
  `aria-invalid="true"` or once the user has left it invalid (`:user-invalid`), the same disabled fade. Playwright's WebKit
  on Windows does not match `:user-invalid` for a textarea that is only too short (`minlength`; Safari not measured), so
  set `aria-invalid` for that case. The tokens are
  the shared ones (`--vera-border-control`, `--vera-radius`, `--vera-surface`, `--vera-fg`, `--vera-fg-muted`,
  `--vera-focus`, `--vera-danger`).
- **Scale:** `data-vera-textarea="sm"` or `"lg"` sets the size around the page's; any other value, or none, is `md`.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the textarea or around it drops
  the look.
- **Resize** is vertical only, and off while disabled.

## Auto-grow

`data-vera-autosize` grows the textarea with its text using CSS alone (`field-sizing: content`: Chrome 123, Firefox
152, Safari 26.2), so there is no script per textarea. An engine without it keeps the usual `rows` height.

- **`rows` is the floor.** The engine ignores `rows` under `field-sizing`, so the floor for `rows="1"` to `rows="10"`
  is restated as that many lines (2 with no `rows`, the HTML default). For more, write `min-block-size: 12lh`.
- **The width** follows the text too, from 20 letters up to the room there is. Write a `width`, such as `width: 100%`, and only the height grows.
- **A cap is yours:** `max-block-size: 8lh` stops the growth at eight lines and scrolls after that.
- It holds under `data-vera-look="none"`: the growth is behavior, not look.
- **No resize handle while it grows**: dragging the handle fixes the height, and the box would stop growing (seen on
  Chromium and Firefox; WebKit's drag was not measured).

## Label, hint, error and count

The textarea never labels itself: use a `<label>` or `<vera-field>`, which wires the label, the hint, the error and the
character count to the textarea as it does for an `<input>`.

<!-- recipe -->
```js
import { adopt } from '@vera-components/textarea';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = '<textarea aria-label="Notes" data-vera-textarea data-vera-autosize></textarea>';
```

## The tag, `<vera-textarea>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-textarea>` goes around your `<textarea>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/textarea/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-textarea>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/textarea/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<label for="notes">Notes</label>
<vera-textarea scale="lg" autosize><textarea id="notes" name="notes" rows="4"></textarea></vera-textarea>
```

`scale` is `sm` or `lg`, and `autosize` lets it grow with its text. The `<textarea>` stays your form's own.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
