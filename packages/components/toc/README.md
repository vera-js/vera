# @vera-components/toc

`<vera-toc>`: around your own list of links to the headings of a page. It marks the link whose section is being read. With no
script the list works as it is. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/toc';

wire([renderer]);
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
- **A fixed header:** set `scroll-padding-top` on what scrolls, or `scroll-margin-top` on the headings, as a jump needs anyway.
  The element reads both, so it has no option of its own.
- **Short last sections:** over the last screen of the page the line slides down to the bottom, so each has its turn.
- **A link that was followed**, here, elsewhere on the page or in the address, stays current until the user scrolls, even where
  its heading cannot reach the top. A wheel or a touch ends that at once; a scroll key or the scrollbar does once the
  jump's own scroll has been still for 150 ms.
- **A long list** that scrolls in a box of its own is scrolled to keep the current link in sight. The page never is.
- **Headings** are found by id, in the element's own root and then in the document, at each read: ones that come later need nothing.
  The links are read again when the list changes.
- **Your rules win:** every look rule has zero specificity, and `data-vera-look="none"` drops the look. The bullets go only inside a
  `<nav>`.
- **Left out:** building the list from the headings, which a server or a build does with no flash.
