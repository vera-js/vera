# @vera-components/button-group

`[data-vera-button-group]`: buttons that belong together, attached, on the `role="group"` you write.

<!-- recipe -->
```js
import '@vera-components/button-group';

document.body.innerHTML = `
  <div role="group" aria-label="Formatting" data-vera-button-group data-vera-toggles>
    <button type="button" aria-pressed="false">Bold</button>
    <button type="button" aria-pressed="true">Italic</button>
  </div>`;
```

- **You write the group and its name.** Tab reaches each button, as in any row of buttons. For one tab stop and arrow keys,
  use `<vera-toolbar>`.
- **Attached:** a direct child, or the direct child of one (`<vera-button>`, a `<vera-menu>`'s trigger), when it is a
  `<button>`, an `<a>` or a `role="button"`. Nothing is clipped, so focus rings are whole.
  `data-vera-orientation="vertical"` stacks them.
- **`data-vera-toggles`**: a press flips an `aria-pressed` button, any number of them. It fires `beforebuttongrouptoggle`
  (cancelable), then `buttongrouptoggle`, on the button and bubbling, with `detail.on`. Leave it out where your framework
  renders `aria-pressed` from its own state. A pressed button of your own gets a tint and an edge of `--vera-accent` (an outline in `Highlight` in forced colors) and keeps its words' color (a page that sets both `background` and `box-shadow` on its buttons draws its own); a `<vera-button>` shows it by its own variant and fill. For one choice of many, use radio buttons, which submit with a form.
- **In a shadow root**, call `adopt(root)` once for the look (and, in a closed one, for the press). A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look.

**The look as a file.** `@vera-components/button-group/button-group.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## Split button

A main action with a menu of others beside it is a group around a button and `@vera-components/menu`. It needs no component of its own.

<!-- recipe -->
```js
import '@vera-components/button-group';
import '@vera-components/menu/plain';

document.body.innerHTML = `
  <form>
    <div role="group" aria-label="Save" data-vera-button-group>
      <button type="submit">Save</button>
      <button type="button" popovertarget="more-ways" aria-haspopup="menu" aria-label="More ways to save">▾</button>
      <div id="more-ways" popover data-vera-menu><button type="submit" name="as" value="draft">Save as draft</button></div>
    </div>
  </form>`;
```

Name the arrow button for what it opens, not "Menu". Tab reaches both. Keep the main action the same from visit to visit: one that
changes to the last choice made surprises.

## The tag, `<vera-button-group>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-button-group>` is your group: give it `role="group"` and a name.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/button-group/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-button-group>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/button-group/behavior` and `@vera-components/button-group/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-button-group role="group" aria-label="Zoom" orientation="vertical">
  <button type="button">Zoom in</button>
  <button type="button">Zoom out</button>
</vera-button-group>
```

`orientation="vertical"` stacks the buttons. With `toggles` a press flips a button that has `aria-pressed`.

What it does comes from `@vera-components/button-group/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
