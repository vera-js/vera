# @vera-components/gradient-editor

A CSS gradient, typed or edited, by a mark on the box around your own text field: a list of the stops and a bar write into it. The tag,
`<vera-gradient-editor>`, does the same in the box's place.

<!-- recipe -->
```js
import '@vera-components/gradient-editor/plain';

document.body.innerHTML = `
  <form>
    <div data-vera-gradient-editor>
      <label>Background <input name="bg" value="linear-gradient(90deg, #ff0000, #0000ff 80%)"></label>
    </div>
  </form>`;
```

## On your own box

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/gradient-editor/dist/vera-gradient-editor.css" />`, or import `@vera-components/gradient-editor/gradient-editor.css` with a
bundler. The import adds the rest, with no core, a frame after the box is added, or as the focus or a press comes to it. With no script the field is as you wrote it.

| `<vera-gradient-editor>` | On your own box |
| --- | --- |
| around the field | `data-vera-gradient-editor` on a `<div>`, or any element of yours that is around it |
| `add-text` and every other word | the same with `data-vera-` before it: `data-vera-add-text` |
| `data-vera-look="none"` | the same |
| works in any shadow root | link `gradient-editor.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

- **The value** is your field's text, sent with the form, and works with no script. Check it on your server: it is free text.
- **Only the token you edit is written.** Midpoints, px, `var()`, `in oklch`, `to top right`, a center, comments and other layers stay as they were typed. The first
  gradient in the text is the one that is edited. Three edits write more than one token, so that no other stop moves on the page: a stop that passes another changes places with
  it, and a stop that comes, goes or passes first has the positions the engine was spacing written down. A band, and any stop of a gradient with a length in it, does not change
  places: past another it is drawn as the engine draws `red 90%, blue 80%`.
- **The list is the editor:** a color, a position and a remove button a stop, for every key and at any zoom. A position keeps the unit it was typed in. The bar and the
  dial are for the pointer, and out of the accessibility tree.
- **On the bar** a press makes a stop of the color that is there (beside a midpoint, the color as if there were none; in a band it parts the band), and it goes on with the pointer. Let go far above or below, a stop is removed; on the way there it
  only looks gone. Escape puts the text back. On the dial Shift goes by 15 degrees.
- **The last two stops stay.** After a removal a button brings the stop back, until the text changes.
- **A color** is the browser's own color input where it is an sRGB color, with an opacity beside it, 0 to 100: either writes the color as `#rrggbb`, or `#rrggbbaa`
  where it is not whole. Any other color is a text, which holds its own opacity: `oklch()`, `var()`.
- **A new stop's color** is a hex where the gradient is blended in sRGB, and a `color-mix()` in any other space.
- **What cannot be placed has no handle:** a length, a `calc()`. It is in the list. A `var()` alone has no position there either, since it could be a direction.
- **The bar is straight** whatever the type. A length is drawn at that length of the bar, not of your box.
- **Nothing is fetched:** the preview and the bar are drawn only where every function in the text is a gradient or a color. With a `url()`, or a `var()`, which can hold one,
  they stay empty and the list still works.
- **A text that is no gradient** is left as typed, with the list away. One that is no background at all, or is not closed, has `aria-invalid` once you are done.
- **An empty field:** "Add a stop" starts with `linear-gradient(#000000, #ffffff)`.
- **Types the text cannot have** are off in the list: a conic has no px. A new type drops the angle, and the center where it has none.
- **Events are the field's own:** `input` while it moves, `change` when it is done. The controls' stay inside, and none of them is sent.
- **A disabled or read-only field** stops all of it. A form reset is followed. After `field.value = …` in a script, fire `input` on the field.
- **Words:** every one is an attribute, `{n}` the stop's number (in the page's numerals) and `{unit}` its unit: `color-text`, `opacity-text`, `position-text`, `midpoint-text`, `remove-text`,
  `remove-midpoint-text`, `add-text`, `undo-text`, `kind-text`, `kinds-text` (six, with commas between), `angle-text`, `across-text`, `down-text`, `space-text`, `auto-text`.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops it.
- **With no look of ours.** `import '@vera-components/gradient-editor/structure'` in place of `@vera-components/gradient-editor` registers the same element with the stops, the handles, the fields, undo and the value of the form, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/gradient-editor/gradient-editor.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a height for `[data-vera-part="preview"]` and `[data-vera-part="bar"]`, which are empty boxes. An edge for `[data-vera-part="handle"]`, seen on light and on dark: ours is a white line in a black one; a midpoint's has `[data-midpoint]`. A focus ring on the handles and a round edge for `[data-vera-part="dial"]`. The stops in rows, `[data-vera-part="stops"]` and its `[data-vera-part="stop"]`, and buttons 24 CSS px high, and as wide where they hold a sign alone.
- **Not in this version:** an editor for several layers, presets (your own buttons write the field and fire `input`), a radial's shape and size, a picker of your own.
  Not tried by hand yet: a screen reader, a touch screen.

## The tag, `<vera-gradient-editor>`

```js
import '@vera-components/gradient-editor';

document.body.innerHTML = `
  <form>
    <vera-gradient-editor>
      <label>Background <input name="bg" value="linear-gradient(90deg, #ff0000, #0000ff 80%)"></label>
    </vera-gradient-editor>
  </form>`;
```

## As one file you can edit

`@vera-components/gradient-editor/kit` is `<vera-gradient-editor>` as one readable file, `kit/vera-gradient-editor.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/gradient-editor/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/gradient-editor/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-gradient-editor>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/gradient-editor/behavior` and `@vera-components/gradient-editor/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/gradient-editor` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
