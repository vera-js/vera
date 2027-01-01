# @vera-components/meter

`[data-vera-meter]`: a look on the native `<meter>` you write: a pill track, and a fill in the tone its value earns.

<!-- recipe -->
```js
import '@vera-components/meter';

document.body.innerHTML = `
  <label>Battery <meter data-vera-meter min="0" max="100" low="20" high="60" optimum="100" value="45">45%</meter></label>
  <label>Disk used <meter data-vera-meter value="0.8">80%</meter></label>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **It is the platform's `<meter>`**: `value`, `min`, `max`, `low`, `high` and `optimum` are yours, and assistive technology
  reads them as they are. Give it a label, and its value as text inside for an engine that shows none.
- **The fill's tone is the engine's judgment of the value**: in the optimum region `--vera-success`, one region away
  `--vera-warning`, two away `--vera-danger`. A plain gauge, with no `low`, `high` or `optimum`, is `--vera-accent`: a disk
  80% full is not good or bad until you say so.
- **The track** is an 8px pill, `--vera-meter-width` wide (10em without it), with an edge that holds 3:1 against the page.
- **Forced colors** keep it, in the system's colors. `data-vera-look="none"` on it, or around it, drops the look.
- For a task's progress, use `<progress>` and `@vera-components/progress`, not a meter.

**The look as a file.** `@vera-components/meter/meter.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-meter>`

The same look as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-meter>` goes around your `<meter>`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/meter/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-meter>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles` and `@vera-components/meter/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<label>Battery <vera-meter><meter min="0" max="100" low="20" high="60" optimum="100" value="45">45%</meter></vera-meter></label>
```

It has no attributes: the value and its bounds stay on the `<meter>`.

It needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look
with no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
