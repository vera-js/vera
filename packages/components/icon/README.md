# @vera-components/icon

An icon is your own `<svg>` with a mark on it: as large as the letters beside it, with no element around it and no script. The tag, `<vera-icon>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/icon/plain';

document.body.innerHTML = `
  <button type="button"><svg data-vera-icon aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor"><path d="M4 10l4 4 8-8"/></svg> Save</button>
  <button type="button"><svg data-vera-icon role="img" aria-label="Close"><use href="/icons.svg#close"></use></svg></button>`;
```

## On your own `<svg>`

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/icon/dist/vera-icon.css" />`, or import `@vera-components/icon/icon.css` with a bundler. That is the whole
icon. The import above only checks your markup in development, and does nothing in production.

| `<vera-icon>` | On your own `<svg>` |
| --- | --- |
| a child `<svg>` | `data-vera-icon` on it |
| `src="/icons.svg#check"` | `<use href="/icons.svg#check">` in it |
| no `label` | write `aria-hidden="true"` |
| `label="Saved"` | write `role="img" aria-label="Saved"` |
| a sprite of another origin or scheme refused | the platform shows nothing of one, and development says why. Nothing refuses `blob:`: write only addresses of your own there |
| what is written wrong is named in development | the same, and an icon that is neither hidden nor named |
| works in any shadow root | link `icon.css` in it; for the checks, call `adopt(root)` from the same import |

It is `1em` wide and high, so `font-size` sizes it; a `width` or `height` of its own stands, and so does any rule of yours. `data-vera-look="none"` leaves the size to you. A `<use>` in a shadow
root finds `#check` in that root only: put the sprite in it, or use a file.

## The tag, `<vera-icon>`

What follows is of the tag.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/icon';

wire([renderer]);
document.body.innerHTML = `
  <vera-icon><svg viewBox="0 0 20 20" fill="none" stroke="currentColor"><path d="M4 10l4 4 8-8"/></svg></vera-icon>
  <svg hidden><symbol id="check" viewBox="0 0 20 20"><path d="M4 10l4 4 8-8"/></symbol></svg>
  <vera-icon src="#check" label="Saved"></vera-icon>`;
```

This element draws, so it needs the renderer. Where `<vera-icon>` is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

### Two sources

- **Your own `<svg>` as a child.** It is kept exactly as you wrote it, and shows before JavaScript loads.
- **`src`, a sprite reference** (`/icons.svg#check`, or `#check` for a sprite already in the page), rendered as
  `<svg><use href>`. Nothing is fetched or parsed: `<use>` references the sprite. It is as large as a letter (`1em`), and any rule of yours sizes it: `vera-icon svg { inline-size: 2rem; block-size: 2rem }`.

If both are given, the child wins, and development says so. The child is looked for when the icon renders, which is
when it connects and when `src` changes, so a child `<svg>` added later takes over at the next `src` change.

### Naming

- No `label`: decorative, so the host gets `aria-hidden="true"` and assistive technology skips it.
- `label="Saved"`: the host gets `role="img"` and `aria-label="Saved"`.
- An icon-only button is named by its icon: `<button><vera-icon src="#close" label="Close"></vera-icon></button>`.
- The icon owns `role`, `aria-label` and `aria-hidden` on its own host, so don't set them yourself.

### Which `src` is shown

Only a relative URL, or `http(s):` on the page's own origin. A relative URL resolves against the page's base URL, but
the origin it must match is the page's own: under a `<base href>` on another origin it is refused as cross-origin, since
the platform would show nothing for it. Every other scheme is refused, including `javascript:`,
`data:` and `blob:`, and development says why. Two of those limits are the platform's own: a `<use>` on another origin
renders nothing, in every engine, and `data:` is blocked everywhere. Refusing `blob:` is our rule: it is stricter than
the platform, and it may relax if someone needs it.

**Inside a shadow root**, `src="#check"` finds `#check` in that shadow root only, never in the document (measured on
Chromium, Firefox and WebKit). Put the sprite inside the same root, or use a file `src`.

### Before JavaScript, and on the server

A child `<svg>` shows before upgrade. A `src` icon shows once the element upgrades, or straight away when the page is
server-rendered with `@verajs/ssr`.

**On a page that wires light-DOM slots** (`@verajs/renderer/slots`, for another component), `<vera-icon>` keeps its children where you wrote them: they are its own, not content for a `<slot>`.

## As one file you can edit

`@vera-components/icon/kit` is `<vera-icon>` as one readable file, `kit/vera-icon.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/icon/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/icon/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-icon>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/icon/behavior` and `@vera-components/icon/kit`.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/icon` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
