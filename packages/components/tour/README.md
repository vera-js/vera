# @vera-components/tour

`<vera-tour>`: notes about the parts of a page, one after another, each beside what it is about. The steps are your own list.

<!-- recipe -->
```js
import '@vera-components/tour';

document.body.innerHTML = `
  <button id="export">Export</button>
  <input id="find" aria-label="Find">
  <vera-tour>
    <details>
      <summary>Show me around</summary>
      <ol>
        <li><h3>Your data</h3><p>Take it with you as a file.</p><a href="#export" data-vera-part="target">Go to Export</a></li>
        <li><h3>Find anything</h3><p>Names and notes.</p><a href="#find" data-vera-part="target">Go to Find</a></li>
      </ol>
    </details>
    <button type="button" data-vera-part="start" hidden>Take the tour</button>
  </vera-tour>`;
```

- **With no script** the steps are a list to read and print, and each link goes to its part of the page.
- **A step is about** the element its link points to: the link marked `data-vera-part="target"`, which the step does not show, else its first
  link to a `#id`. With no link, or a target that is not shown, the step is in the middle of the window and the tour goes on.
- **The page stays usable.** The step is a `popover="manual"`, nothing is inert and nothing lies over the page. The target has an outline.
- **It starts when you say so:** the start button, or `start(index)`. It never starts by itself and remembers nothing.
- **The start button** is a child of the element, or of a box in it, written `hidden`: it is shown once it works.
- **Placement:** `placement` on the element, or `data-placement` on a step: `bottom` (default), `top`, `start` or `end`. Where there is no room, the
  first side that has it. A target larger than the window leaves no such side, and the step lies over part of it.
- **Focus** goes to the step's heading, so its text is read first. `data-stay-in` on a step puts focus in the target, for "type here", and the
  text is said. At the end focus goes back to where it was, unless it is in the page by then.
- **Escape ends it.** A list, a menu or a dialog that closes on the same press has it first. No arrow keys: they belong to your fields.
- **Your own panel:** a child marked `data-vera-part="panel"`, written `hidden`, with any of the parts `count`, `step` (where the step's content
  goes), `previous`, `next`, `done` and `close`. Without one, one is made, worded by `previous-text`, `next-text`, `done-text` and `close-text`.
- **Other words:** `count-message` with `{number}` and `{count}`, in the page's numerals (and `count-message-one`, `-few`… for a
  language's plural forms of `{count}`), and `about-message` with `{name}`, which tells a screen reader what the step is about.
- **Events:** `beforetourstep`, cancelable, then `tourstep`, both with `{ index, step }`; `tourend` with `{ reason, index }`, `reason` being `done`,
  `close`, `escape` or `script`. Open the tab or menu a step is about in `beforetourstep`. Where that takes time, cancel it and call `start(index)` after.
- **A step's nodes are moved,** not copied, and go back: your listeners stay. An `<iframe>` in a step loads again.
- **A target in a modal dialog** needs the tour in that dialog: everything outside it is inert.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the panel's. The outline is `[data-vera-tour-target]`.
- **With no look of ours.** `import '@vera-components/tour/structure'` in place of `@vera-components/tour` registers the same element with the steps, the panel beside its target, the focus, Escape, the words and the events, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/tour/tour.css`, which has the target's outline too. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the panel and the mark on its target. `[data-vera-part="panel"]` is the browser's own popover: give it a `max-inline-size` and a `max-block-size` smaller than the window, with `overflow: auto`, or a long step runs out of sight. `[data-vera-tour-target]` is the element a step is about, and nothing else shows which it is: outline it, and leave its own ring where it is `:focus-visible`. What takes the focus in the panel is a heading of yours or a button: give each a mark for `:focus-visible`.
- **Not in this version:** a dimmed page, a step that blocks it, waiting for a press on the target. Not tried by hand yet: a screen reader.

## As one file you can edit

`@vera-components/tour/kit` is `<vera-tour>` as one readable file, `kit/vera-tour.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/tour/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/tour/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-tour>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/anchor`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/tour/behavior` and `@vera-components/tour/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/tour` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
