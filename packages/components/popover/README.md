# @vera-components/popover

A place and a look for the `popover` you write.

<!-- recipe -->
```js
import { adopt } from '@vera-components/popover';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <button type="button" popovertarget="filters">Filters</button>
  <div id="filters" popover data-vera-popover aria-label="Filters">
    …
    <button type="button" popovertarget="filters" popovertargetaction="hide">Done</button>
  </div>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element: the platform opens it,
closes it on Escape or a press outside, and stacks a nested one, before any script runs.

**Name it** with `aria-label` or `aria-labelledby`; development warns when it opens without one. A heading inside does not name it.

**Placement.** Below the button that opened it, from the button's start. `data-vera-placement` is `block-start`, `inline-start` or
`inline-end`. It flips when there is no room, and is never taller than the window: it scrolls. Where the engine has no anchor
positioning it opens in the middle, as the platform does. The popover needs an `id`, and the button must be in the same tree.

**Not in this version:** refusing a close (the platform's `beforetoggle` cannot be canceled on hide), an arrow, and a modal, which
is `<vera-dialog>`.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the popover or around it drops them and
keeps the placement.

**The look as a file.** `@vera-components/popover/popover.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-popover>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-popover>` is the popover, and your button has its id.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/popover/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-popover>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/popover/behavior` and `@vera-components/popover/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<button type="button" popovertarget="filters">Filters</button>
<vera-popover id="filters" popover aria-label="Filters" placement="inline-end">…</vera-popover>
```

`placement` is the side it opens on.

What it does comes from `@vera-components/popover/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
