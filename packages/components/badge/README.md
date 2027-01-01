# @vera-components/badge

`[data-vera-badge]`: a small label on the markup you write, in a tone, soft, filled or outlined, sized to the text around it.

<!-- recipe -->
```js
import '@vera-components/badge';

document.body.innerHTML = `
  <h2>Releases <span data-vera-badge="accent">New</span></h2>
  <p>Build <span data-vera-badge="success" data-vera-appearance="filled">Passed</span>
     Tests <span data-vera-badge="danger" data-vera-appearance="outlined">3 failed</span>
     Inbox <span data-vera-badge>12</span></p>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **The tone** is the attribute's value: `accent`, `success`, `warning`, `danger`, anything else neutral. They are the shared
  tokens (`--vera-accent`, `--vera-success`, `--vera-warning`, `--vera-danger`, `--vera-fg-muted`), so a page's theme sets them.
- **The variant** is `data-vera-appearance`: soft without it (a tint, with the tone as its text), `filled`, or `outlined`.
- **Your own hue:** `--vera-badge-color` on the badge (an issue label's color) replaces the tone. Solid text is
  `--vera-accent-fg`, so check the contrast of a hue of your own.
- **Its size** follows the text around it: three quarters of it, 20px tall in 16px text. Digits are tabular, so a count that
  changes keeps its width.
- **It is text**, with no role. A badge that tells of something new (a count of unread messages) needs words a screen reader
  can hear, such as `aria-label` on what it sits in; if it changes while the page is open, that is your live region.
- **Forced colors** draw its edge in every variant. `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/badge/badge.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-badge>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-badge>` is the badge itself.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/badge/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-badge>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/badge/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<h2>Releases <vera-badge variant="accent">New</vera-badge></h2>
<vera-badge variant="success" appearance="filled">Passed</vera-badge>
```

`variant` is the tone (`accent`, `success`, `warning`, `danger`), `appearance` is `filled` or `outlined`.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run. Where its text runs the other way than the words around it, give it a `dir`: a tag does not set its text apart from the line as a `<div>` does.
