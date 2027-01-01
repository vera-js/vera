# @vera-components/kbd

Your own `<kbd>`, spelled the way the reader's platform spells a shortcut: `Mod+Shift+K` is ⇧⌘K on Apple devices and Ctrl+Shift+K elsewhere, one `<kbd>` for each key, with each symbol's word
given to assistive technology. The tag, `<vera-kbd>`, does the same.

<!-- recipe -->
```js
import '@vera-components/kbd/plain';

document.body.innerHTML = '<p>Search with <kbd data-vera-kbd data-vera-keys="Mod+K">Ctrl+K</kbd>, close with <kbd data-vera-kbd>Esc</kbd>.</p>';
```

## On your own `<kbd>`

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/kbd/dist/vera-kbd.css" />`, or import `@vera-components/kbd/kbd.css` with a bundler. The import does the
rest, and needs no core. **One key** that every platform spells alike, `<kbd data-vera-kbd>Esc</kbd>`, needs the file alone.

| `<vera-kbd>` | On your own `<kbd>` |
| --- | --- |
| `keys` | `data-vera-kbd data-vera-keys="Mod+K"`, around the text to show with no script |
| `platform` | `data-vera-platform` |
| `data-vera-look="none"` | the same: no look, and each symbol's word still spoken |
| `spellKeys`, `platformOf` from `./element` | the same, from `./plain` |
| works in any shadow root | link `kbd.css` in it, and call `adopt(root)` from the same import, once for each root |

One that stands in the page at the import is spelled at once. One that is added later is heard a frame after it, by the start of an animation of nothing on it, so your text shows for that
frame; an `animation` of your own on it, or `animation: none !important`, takes that away. From then on a change of its keys, its platform or its text is followed.

A server knows no reader's platform. It writes the text, `Ctrl+K`, or a `<kbd data-vera-kbd>` for each key with a `+` between, which `kbd.css` draws before any script runs.

## The tag, `<vera-kbd>`

What follows is of the tag. What it says of the keys, of what is spoken and copied, and of the look holds for a marked `<kbd>` too.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/kbd';

wire([renderer]);
document.body.innerHTML = '<p>Search with <vera-kbd keys="Mod+K"></vera-kbd>.</p>';
```

This element draws, so it needs the renderer. Where `<vera-kbd>` is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

### Keys

`keys` is `+`-separated names, in any case:

- **Modifiers:** `Mod` (Command on Apple, Ctrl elsewhere), `Ctrl`, `Alt`, `Shift`, `Meta`, and the aliases `Cmd` and
  `Command` and `Win` (Meta), `Option` (Alt) and `Control` (Ctrl), the words menu and command-palette read too. They are shown in one order whatever order you write them in:
  Control, Option, Shift, Command, which is Apple's (⇧⌘Z) and the usual order elsewhere (Ctrl+Shift+Z).
- **Named keys:** `Enter`, `Escape`, `Tab`, `Space`, `Backspace`, `Delete`, `ArrowUp`, `ArrowDown`, `ArrowLeft`,
  `ArrowRight`, `Home`, `End`, `PageUp`, `PageDown`, the function keys, and `Plus` for the + key itself.
- **Anything else** is shown as written, one key; a single letter as its capital.

`Meta` is Command on Apple, Win on Windows and Meta elsewhere (Linux calls it Super, ChromeOS Search).

**A sequence** (G, then I, as GitHub's shortcuts are) is one element per step, with your own word between:
`<vera-kbd keys="G"></vera-kbd> then <vera-kbd keys="I"></vera-kbd>`. `+` always means pressed together.

### Platform

The reader's platform is read when the element renders. `platform="apple"`, `"windows"` or `"other"` forces one, for
a page that shows both spellings.

**On the server**, the reader's platform is unknown, so a server always renders the word spelling (`platform="windows"`
keeps Win). On an Apple device the client re-spells
it once, when the element connects. An arrow is a symbol on every platform, so the server returns the rule that speaks
its word, once per page, in `renderToString`'s `styles`: put them in the page and a served arrow is spoken before any
script runs.

### What is spoken, and what is copied

A symbol is shown as `aria-hidden` text, and its word is spoken from CSS: the element adopts its one sheet into the root it
renders in, so this works whether or not the app wired `@verajs/styles`. Copying ⇧⌘K copies exactly "⇧⌘K".

The Apple signs (⇧ ⌘ ⌥ ⌃ ⌫ and the arrows) are characters, which Apple's own fonts have. Shown elsewhere (`platform` set to
Apple's), a page font that lacks them makes the browser look for one that has them, once for each size and weight.

A page whose own styles remove that rule (`content: none` on `[data-vera-word]::before`, or a stylesheet that drops
component styles) leaves every symbol silent: Apple's modifiers and named keys, the arrows, and punctuation (`/` is
"Slash", `,` "Comma") on every platform. A key already shown as a word needs no rule.

### The look

Each key is a keycap: a hairline border with a heavier one below, its border `--vera-border` (a shared token; without
it, a mix of `currentColor`, so a key takes the color of the text it sits in and a dark page needs nothing) and its
corners a share of the shared `--vera-radius` (.35 of it, 3.5px by default, so one token rounds every component).
Every other length is in `em` (the borders keep a 1px and 2px floor, so the depth survives pixel rounding), so a key follows
the text around it at any size, and a key is an inline box, so in running
text it never pushes its line apart. The combo takes the page's font, not the browser's `monospace` for `<kbd>`; one
rule of your own brings mono keycaps back, by the rule below. Forced colors keep the
border in the system's color. `data-vera-look="none"` on the element (or a key) drops the look; the words stay.
In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.
The look only reaches this element's own keys, never a plain `<kbd>` elsewhere on the page.

## Spelling a string

`@vera-components/kbd/plain` exports the two functions that spell the keys, for a caller holding only a string
(a `title`, a toast, a command palette's own row):

<!-- recipe -->
```js
import { platformOf, spellKeys } from '@vera-components/kbd/plain';

const join = (platform) => spellKeys('Mod+Shift+K', platform).map((key) => key.text).join(platform === 'apple' ? '' : '+');
join('apple'); // '⇧⌘K'
join('windows'); // 'Ctrl+Shift+K'
join(platformOf(navigator)); // the reader's
```

Each key is `{ text, word }`: `word` is what to say for a symbol, and `null` when `text` is already a word.

## As one file you can edit

`@vera-components/kbd/kit` is `<vera-kbd>` as one readable file, `kit/vera-kbd.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/kbd/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/kbd/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-kbd>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/kbd/behavior` and `@vera-components/kbd/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/kbd` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
