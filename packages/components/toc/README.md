# @vera-components/toc

`<vera-toc>`: around your own list of links to the headings of a page. It marks the link whose section is being read. With no
script the list works as it is.

<!-- recipe -->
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
- **With no look of ours.** `import '@vera-components/toc/structure'` in place of `@vera-components/toc` registers the same element with the current link, a jump kept as current, and a long list kept in sight, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/toc/toc.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the current link: `a[aria-current="true"]`, since nothing else shows it, by more than a color, and under forced colors by an edge or a system color. `list-style: none`, the step in of a list in a list, and links at least 24 CSS px high.
- **Left out:** building the list from the headings, which a server or a build does with no flash.
