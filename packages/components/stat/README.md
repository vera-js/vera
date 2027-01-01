# @vera-components/stat

`[data-vera-stat]`: figures on the `<dl>` you write: a muted label over a large value, and a change that says up, down or flat
by shape as well as color.

<!-- recipe -->
```js
import '@vera-components/stat';

document.body.innerHTML = `
  <dl data-vera-stat>
    <div><dt>Revenue</dt><dd>$48,200</dd><dd data-vera-part="change" data-vera-trend="up">+4.1% from May</dd></div>
    <div><dt>Refunds</dt><dd>$1,310</dd><dd data-vera-part="change" data-vera-trend="up" data-vera-sense="inverse">+12% from May</dd></div>
    <div><dt>Active users</dt><dd>3,204</dd><dd data-vera-part="change" data-vera-trend="flat">No change</dd></div>
  </dl>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **Each figure** is a `<div>` in the list holding its `<dt>` label and its `<dd>` value: what a screen reader reads as a term and
  its definition. They sit in a row that wraps, each at least 10em wide.
- **The value** is large, with tabular digits, so a figure that updates keeps its width.
- **The change** is another `<dd>`, `data-vera-part="change"`, with `data-vera-trend` `up`, `down` or `flat`: an arrow (or a bar)
  beside it in its color, up as `--vera-success` and down as `--vera-danger`. The arrow is not read, so **the change's text must say
  its direction itself**: "+4.1%", "down 3", "No change".
- **When up is bad** (a cost, an error rate), `data-vera-sense="inverse"` on the change, or on the whole list, swaps the colors.
- In a card it takes the card's padding. `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/stat/stat.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-stat>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-stat>` goes around your `<dl>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/stat/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-stat>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/stat/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<vera-stat>
  <dl>
    <div><dt>Revenue</dt><dd>$48,200</dd><dd data-vera-part="change" data-vera-trend="up">+4.1% from May</dd></div>
  </dl>
</vera-stat>
```

`sense="inverse"` makes up bad for every figure in it.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
