# @vera-components/hover-card

A preview of where a link goes, shown when the pointer rests on it or a keyboard user stops there.

<!-- recipe -->
```js
import { adopt } from '@vera-components/hover-card';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <a href="/ada" data-vera-hover-card="ada">Ada Lovelace</a>
  <div id="ada" popover="manual" data-vera-hover-card>Mathematician. <a href="/ada/notes">Notes</a></div>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element and nothing per link.

**For links only.** Touch opens nothing and the link is followed, so everything in the card must also be on the page it goes to.
For a button, use a popover it opens.

**Opening and closing.** It opens after 600 ms (`data-vera-delay` on the card is its own wait, in milliseconds), at once within 300 ms of another closing, and closes 300 ms after the pointer leaves,
which is the time to cross to the card. One is open at a time. It stays open while a press that began in it is down, a text
selection is in it, or a list, popover or modal opened from it is open.

**Keyboard.** A link focused by the keyboard opens its card after the same wait. Escape closes it, returning focus to the link
if it was in the card. It closes when focus leaves both. Where only the pointer opened it, over the page itself, the Escape goes on to your page as well.

**Placement.** Below the link, centered (in a part that runs the other way than the page it starts where the link starts: Firefox misplaces a centered one there); `data-vera-placement` on the card is `block-start`, `inline-start` or `inline-end`. It flips when there
is no room.

**Screen readers.** No role and no relation to the link is written in this version.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the card or around it drops them.

**The look as a file.** `@vera-components/hover-card/hover-card.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.
