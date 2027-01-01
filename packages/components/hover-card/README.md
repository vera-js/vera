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

## The tag, `<vera-hover-card>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-hover-card>` is the card, and the link has its id.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/hover-card/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-hover-card>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/hover-card/behavior` and `@vera-components/hover-card/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<a href="/ada" data-vera-hover-card="ada">Ada Lovelace</a>
<vera-hover-card id="ada" popover="manual" placement="block-start">Mathematician.</vera-hover-card>
```

`placement` is the side it opens on, `delay` its own wait in milliseconds.

What it does comes from `@vera-components/hover-card/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
