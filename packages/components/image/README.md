# @vera-components/image

`[data-vera-image]`: a placeholder behind the `<img>` you write and a fallback over it when it fails, with no element of its
own and nothing per image.

<!-- recipe -->
```js
import '@vera-components/image';

document.body.innerHTML = `
  <span data-vera-image style="--vera-image-placeholder:url(tiny.webp)">
    <img src="photo.jpg" alt="The harbor" width="800" height="600">
    <span data-vera-part="fallback" aria-hidden="true" hidden>Photo unavailable</span>
  </span>`;
```

- **The placeholder** is `--vera-image-placeholder`, or a plain fill without it. A strict Content-Security-Policy refuses a
  `style` attribute: set the property in a class. It goes once the image has loaded, so a transparent image has nothing
  behind it. Before the script runs it shows while the image loads.
- **Give the image `width` and `height`**, so the box has its size from the start.
- **When it fails**, the box's `data-vera-image` is `failed` (`loaded` when it works) and `data-vera-part="fallback"` is shown
  over it. The image keeps its `alt` as its name, so give the fallback `aria-hidden="true"` unless it holds a control. With no
  fallback the browser shows the `alt`. A new `src` that loads takes the fallback away; while it
  loads, the state stays as it was, with no placeholder after an image that had loaded.
- **Images that ended before the script** are read when it loads. One that loaded or failed outside the page and was then put in
  it fires nothing there: call `adopt(root)` again to read it.
- **Rounding the corners** is yours: round the image, and the box if it has a placeholder. The box clips nothing, so a link inside
  keeps its focus ring.
- **In a shadow root**, call `adopt(root)` for the look and the events. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look; the fallback still works.

**The look as a file.** `@vera-components/image/image.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-image>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-image>` is the box around your `<img>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/image/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-image>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/image/behavior` and `@vera-components/image/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-image>
  <img src="/harbor.jpg" alt="The harbor" width="240" height="140">
  <span data-vera-part="fallback" aria-hidden="true" hidden>Photo unavailable</span>
</vera-image>
```

Whether the image came is written on the tag as `data-vera-image="loaded"` or `"failed"`.

What it does comes from `@vera-components/image/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
