# @vera-components/toc

Your own list of links to the headings of a page, by a mark on its `<nav>`: the link whose section is being read is marked. With no script the list works as it is. The tag, `<vera-toc>`,
does the same around it.

<!-- recipe -->
```js
import '@vera-components/toc/plain';

document.body.innerHTML = `
  <nav data-vera-toc aria-label="On this page">
    <ol><li><a href="#one">One</a></li><li><a href="#two">Two</a></li></ol>
  </nav>
  <h2 id="one">One</h2><p>Text</p>
  <h2 id="two">Two</h2><p>Text</p>`;
```

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/toc/dist/vera-toc.css" />`, or import `@vera-components/toc/toc.css` with a bundler. Everything below is the
same with the tag and with the mark, which is served a frame after it is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds no current link until then: call `adopt(document)`, from the same import, after you add one. In a shadow root, link the sheet and call `adopt(root)` from the same import, once for each root.

- **Exactly one link is current**, with `aria-current="true"`: the last heading that has reached the top of what scrolls, or the
  first link above them all. Where no linked heading is shown, none is.
  An `aria-current="true"` your server wrote on a link of the list is taken over; another value (`page`) is left alone.
- **A fixed header:** set `scroll-padding-top` on what scrolls, or `scroll-margin-top` on the headings, as a jump needs anyway.
  The element reads both, so it has no option of its own.
- **Short last sections:** over the last screen of the page the line slides down to the bottom, so each has its turn.
- **A link that was followed**, here, elsewhere on the page or in the address, stays current until the user scrolls, even where
  its heading cannot reach the top. A wheel or a touch ends that at once; a scroll key or the scrollbar does once the
  jump's own scroll has been still for 150 ms. So a scroll by a script or a held key within that time counts as the jump's. The
  address the page was opened at counts as followed only where its heading is in view.
- **A click canceled** on the link or inside the element follows nothing, so with a router that cancels it and scrolls by itself, the
  scroll decides. One canceled further out still counts as followed.
- **A long list** that scrolls in a box of its own is scrolled to keep the current link in sight. The page never is.
- **Headings** are found by id, in the element's own root and then in the document, at each read: ones that come later need nothing.
  The links are read again when the list changes.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look. The bullets go only inside a
  `<nav>`.
- **The tag with no look of ours.** `import '@vera-components/toc/structure'` in place of `@vera-components/toc` registers the same element with the current link, a jump kept as current, and a long list kept in sight, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/toc/toc.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the current link: `a[aria-current="true"]`, since nothing else shows it, by more than a color, and under forced colors by an edge or a system color. `list-style: none`, the step in of a list in a list, and links at least 24 CSS px high.
- **Left out:** building the list from the headings, which a server or a build does with no flash.

## The tag, `<vera-toc>`

```js
import '@vera-components/toc';

document.body.innerHTML = `
  <vera-toc>
    <nav aria-label="On this page">
      <ol><li><a href="#one">One</a></li><li><a href="#two">Two</a></li></ol>
    </nav>
  </vera-toc>
  <h2 id="one">One</h2><p>Text</p>
  <h2 id="two">Two</h2><p>Text</p>`;
```

## As one file you can edit

`@vera-components/toc/kit` is `<vera-toc>` as one readable file, `kit/vera-toc.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/toc/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/toc/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-toc>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/toc/behavior` and `@vera-components/toc/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/toc` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
