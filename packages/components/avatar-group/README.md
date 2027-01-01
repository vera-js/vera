# @vera-components/avatar-group

`[data-vera-avatar-group]`: people's faces, overlapped, on the list you write.

<!-- recipe -->
```js
import { adopt } from '@vera-components/avatar-group';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <ul data-vera-avatar-group role="list" aria-label="People on this page">
    <li><img src="data:," alt="Ana" width="40" height="40"></li>
    <li><img src="data:," alt="Ben" width="40" height="40"></li>
    <li><button type="button" popovertarget="rest" aria-label="4 more people">+4</button></li>
  </ul>
  <div id="rest" popover aria-label="4 more people">Cleo, Dev, Eli, Fay</div>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element and no script after the
sheet.

**Write** a list with a name and one face per item: a `<vera-avatar>`, or an `<img>` cut to a circle by your own rule. Keep
`role="list"`: Safari is said to drop the list role where the bullets are taken off, which was not tested here with a screen reader.
Each face needs its person's name, unless the name is printed beside it.

**"+4" is your button**, opening your popover or menu, so a keyboard reaches it. Give it `type="button"` and a name that says what it
is. No number is worked out here: your server knows it.

**Size.** Set `--vera-avatar-size` (2.5em) on the list: the faces and the overlap both read it, at least 24px. Every face in a group is one size, so
leave `scale` off the avatars. Leave the status dot off too: the next face is over it. `data-vera-shape="rounded"` on the list is for faces that are not circles.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the list drops them.

**The look as a file.** `@vera-components/avatar-group/avatar-group.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-avatar-group>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-avatar-group>` goes around your `<ul>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/avatar-group/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-avatar-group>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/avatar-group/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-avatar-group shape="rounded">
  <ul role="list" aria-label="People on this page">
    <li><img src="ana.jpg" alt="Ana" width="40" height="40"></li>
    <li><button type="button" aria-label="4 more people">+4</button></li>
  </ul>
</vera-avatar-group>
```

`shape="rounded"` cuts straight, for faces that are not circles.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
