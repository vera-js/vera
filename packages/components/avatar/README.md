# @vera-components/avatar

Your own `<img>`, with initials in a color from the name when there is no image or it fails to load, by a mark on the element around it. The name is announced exactly once. The tag,
`<vera-avatar>`, does the same.

<!-- recipe -->
```js
import '@vera-components/avatar/plain';

document.body.innerHTML = `
  <span data-vera-avatar><img src="/ada.jpg" alt="Ada Lovelace"></span>
  <span data-vera-avatar data-vera-name="Grace Hopper"></span>
  <span data-vera-avatar="lg" data-vera-shape="rounded" data-vera-name="Alan Turing">
    <span data-vera-part="status" data-vera-status="online">Online</span>
  </span>`;
```

## On your own element

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/avatar/dist/vera-avatar.css" />`, or import `@vera-components/avatar/avatar.css` with a bundler. With it an
image has its size and crop before any script runs. The import adds the initials, and needs no core.

| `<vera-avatar>` | On your own element |
| --- | --- |
| `scale` | the value of the mark: `data-vera-avatar="sm"`, `"lg"` |
| `name`, `shape`, `fallback-delay` | `data-vera-name`, `data-vera-shape`, `data-vera-fallback-delay` |
| `data-vera-look="none"` | the same |
| `data-status` on the status part | `data-vera-status` |
| the status part, the tokens, who says the name | the same |
| what is missing named in development | the same, and a mark on the `<img>` itself, which nothing can be drawn over |
| works in any shadow root | link `avatar.css` in it, and call `adopt(root)` from the same import, once for each root |

One that stands in the page at the import is served at once. One that is added later is heard a frame after it, by the start of an animation of nothing on it; an `animation` of your own on
it, or `animation: none !important`, takes that away. From then on its image and its name are followed.

## The tag, `<vera-avatar>`

What follows is of the tag. What it says of the image, the initials, the name, the status and the look holds for a marked element too.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/avatar';

wire([renderer]);
document.body.innerHTML = '<vera-avatar name="Grace Hopper"></vera-avatar>';
```

This element draws, so it needs the renderer. Where `<vera-avatar>` is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

### Your image

Write the `<img>` inside the element, in a `<picture>` or a link if you like. It is never made, moved or copied, so
it shows before the script runs, and `srcset`, `loading="lazy"` and caching are the platform's. The element writes one
mark onto it, `data-vera-avatar`, valued `loading`, `loaded` or `failed`, and takes it off when the image leaves.

While the image loads, nothing is drawn over it, so no initials flash. When it fails, or had failed before the
script ran, or has no `src`, the initials show. Give it a new `src` and it is tried again.

On a slow network, `fallback-delay="600"` shows the initials over an image still loading after 600 milliseconds,
until it loads or fails; a new image or `src` waits again. A fast load never shows them, so nothing flashes.

### Initials

From `name`, else from the image's `alt`. Write `name` when the `alt` is a sentence ("Portrait of Ada").

- The first and last words give one letter each; one word gives one. A note in brackets at the end is left out.
- A script without capitals (Chinese, Japanese, Korean, Arabic, Hindi and others) gives one character.
- A letter keeps its accents, and an emoji is never split. The look shows them in capitals.
- With no name at all, a person is drawn.

### Who says the name

- **An `<img>` with an `alt`** names the avatar, loaded or failed, and the initials are `aria-hidden`.
- **`alt=""`** says the name is written beside it: the avatar is silent.
- **No `<img>`**: the initials are one image named by `name`. If the name is written beside the avatar, put
  `aria-hidden="true"` on the element.

In development, an avatar with no `<img>` and no `name` warns `avatar-no-name`, an `<img>` with no `alt` warns
`avatar-no-alt`, and a status with no text warns `avatar-status-silent`.

### Status

A child of the element marked `data-vera-part="status"` becomes a dot at the corner. Write the word in it: the look
hides it and a screen reader speaks it. `data-status` picks a shape as well as a color, so it is never told by color
alone: `online` is a disc, `away` a crescent, `busy` has a bar, `offline` is a ring.

### The look

- `scale`: `sm` or `lg`; none is `--vera-avatar-size` (2.5em). `shape`: `circle`, `rounded` or `square`; none is
  `--vera-avatar-radius` (a circle).
- The color is one of twelve hues, the same for a name everywhere, at a lightness that keeps the initials at 4.5:1 or
  better in light and dark. `--vera-avatar-bg` and `--vera-avatar-fg` replace it: set them as a pair.
- `--vera-avatar-status` is the dot's color. The shared tokens read are `--vera-accent`, `--vera-danger`,
  `--vera-fg-muted`, `--vera-hover`, `--vera-radius` and `--vera-surface`.
- In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. In forced colors the initials get an edge and the dot
  system colors.
- `data-vera-look="none"` on the element drops all of it, placement included: a failed image then shows the
  browser's own `alt` text beside the initials, until you hide one (`img[data-vera-avatar="failed"]`). On the `<img>`
  or the status it drops that node's alone.

### Before the script, and on a server

Your `<img>` has its look where its mark is in the HTML and the kit file's sheet is on the page, as `@verajs/ssr` serves it. (`avatar.css` is for an avatar with no tag.) The server writes the mark, and renders the initials of an
avatar that has no image, or one with no `src`. It cannot know whether an image will fail: that one shows its `alt`, as any image does, and the initials come with the script.

In HTML that nothing renders, write a bare `data-vera-avatar` on the `<img>` yourself. The element writes the image's state into it once it runs.

### Your own tag

`@vera-components/avatar/element` registers nothing at import: `defineAs(tag)` registers the avatar under a tag of your
own and returns its class.

## As one file you can edit

`@vera-components/avatar/kit` is `<vera-avatar>` as one readable file, `kit/vera-avatar.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/avatar/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/avatar/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-avatar>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/avatar/behavior` and `@vera-components/avatar/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/avatar` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
