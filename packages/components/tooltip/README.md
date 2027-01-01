# @vera-components/tooltip

`[data-vera-tooltip]`: a tooltip on the markup you write, with no element of its own and nothing per trigger.

```html
<button aria-describedby="save-tip">Save</button>
<span id="save-tip" data-vera-tooltip popover="manual">Saves a draft</span>

<button aria-labelledby="add-tip">+</button>
<span id="add-tip" data-vera-tooltip popover="manual">Add a row</span>
<script type="module">import '@vera-components/tooltip';</script>
```

- **The ARIA is the link.** A trigger is any element whose `aria-labelledby` or `aria-describedby` names a
  `[data-vera-tooltip]`. It is found when the pointer or the focus reaches it, so triggers can be added, swapped and
  served with nothing to set up.
- **`aria-labelledby` makes the tooltip the control's name** (an icon-only button). While it shows, the bubble is
  `aria-hidden`, so the name is not read twice. **`aria-describedby` makes it a description** (`role="tooltip"`).
- **Write `popover="manual"`**, and the browser hides the tooltip before any script runs.
- **Hover** opens after 500 ms (`data-vera-delay` on the tooltip is its own wait, in milliseconds; a press on the trigger
  cancels it and closes an open one), and at once within 300 ms of another closing. It stays open while the pointer is on the
  bubble. **Keyboard focus** opens it at once. One is open at a time.
- **Escape** closes the tooltip and nothing around it: in a dialog or a popover the next Escape is theirs. Where only the pointer opened it, over the page itself, the key goes on to your page
  as well: the mouse may just rest there.
- **Touch** opens nothing: the name or description is in the accessibility tree already.
- **Text only.** For anything to click, use a button that opens a popover.
- **Placement:** above, centered, flipping when there is no room. Where the tooltip runs the other way than the page (a right-to-left part
  of a left-to-right page) it starts where its trigger starts: Firefox misplaces a centered one there. `data-vera-placement="block-end"`, `"inline-start"` or
  `"inline-end"` picks another side.
- **In a shadow root**, call `adopt(root)` once: a move between two elements of one shadow tree never reaches the
  document. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the tooltip or around it
  drops the look and keeps the placement.
- **Known gap, Firefox:** inside an ancestor moved or scaled with CSS (`transform`, `translate`, `scale`), Firefox 159
  places an anchored popover where its trigger would be without the transform. Read on plain popovers and on
  `<vera-menu>` and `<vera-select>`; this package uses the same placement and was not measured there itself.

**The look as a file.** `@vera-components/tooltip/tooltip.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

<!-- recipe -->
```js
import { adopt } from '@vera-components/tooltip';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = '<button aria-describedby="t">Save</button><span id="t" data-vera-tooltip popover="manual">Saves a draft</span>';
```

## The tag, `<vera-tooltip>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-tooltip>` is the tooltip, and its control has its id.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/tooltip/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-tooltip>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/tooltip/behavior` and `@vera-components/tooltip/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<button type="button" aria-describedby="save-tip">Save</button>
<vera-tooltip id="save-tip" popover="manual" placement="block-end">Saves a draft</vera-tooltip>
```

`placement` is the side it shows on, `delay` its own wait in milliseconds.

What it does comes from `@vera-components/tooltip/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
