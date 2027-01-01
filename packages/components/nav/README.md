# @vera-components/nav

`[data-vera-nav]`: a look for your own navigation list, its groups native `<details>`.

<!-- recipe -->
```js
import { adopt } from '@vera-components/nav';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <nav data-vera-nav aria-label="Docs">
    <ul>
      <li><a href="/start" aria-current="page">Start</a></li>
      <li><details><summary>Guides</summary><ul><li><a href="/guides/one">One</a></li></ul></details></li>
    </ul>
  </nav>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element and no script after the
sheet: the links work, a group opens and the keyboard moves as the browser does it.

**Write** the `<nav>`, with a name when the page has more than one (leave the word "navigation" out of it: the role says it). Put
`aria-current="page"` on the link to this page, and `aria-current="true"` on a link to the section it is in. Nothing here reads the
address. A closed group that holds the current link is marked on its summary.

**A group that also has a page** is a link and a `<details>` in the same item: one control cannot both go somewhere and open.

**`data-vera-orientation="horizontal"`** is a top bar of links. For a group in it use a button and a popover, not `<details>`, which
opens inside the bar and pushes it apart.

**A panel of your own inside an item** keeps its own look, but a `<details>` in a list item there is drawn as a group: use
`data-vera-look="none"` on a `<nav>` of its own, or other markup.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. The chevron (`summary::after`) weighs one pseudo-element.
`data-vera-look="none"` on the `<nav>` drops it.

**The look as a file.** `@vera-components/nav/nav.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-nav>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-nav>` goes around your `<nav>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/nav/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-nav>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/nav/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-nav orientation="horizontal">
  <nav aria-label="Site">
    <ul><li><a href="/docs" aria-current="page">Docs</a></li><li><a href="/blog">Blog</a></li></ul>
  </nav>
</vera-nav>
```

`orientation="horizontal"` is a bar.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
