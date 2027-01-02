# @vera-components/icon

## 0.1.7

### Patch Changes

- 6bb9aed: The kit file's `static dependencies` now says what the file needs whenever it runs, and a new line beside it, `static hydrationOptional = true`, says that a tag a server drew needs no script at all: not this file, not the renderer, not `@verajs/renderer/hydration`. Until now an empty list said the second thing and left the first unsaid, so a `<vera-spinner>` or a `<vera-icon>` with `src` that a script made on a page without the renderer drew nothing. Those two lists gain `@verajs/renderer`; the others name what the file imports. Read both as the class's own fields. `hydrationOptional` is never `false`: where it is absent, nothing is known.

## 0.1.6

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.1.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.1.4

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.1.3

### Patch Changes

- 6b27252: README examples: the panels are `<div>`s and not a second `<main>`, and the icon's sprite example has its sprite.

## 0.1.2

### Patch Changes

- 9ceaa3b: Your own `<svg data-vera-icon aria-hidden="true">` with `icon.css` is all an icon needs, with no script and no element around it. `@vera-components/icon/plain` checks its markup in development and does nothing in production. `<vera-icon>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- 6c03b4a: A server-rendered `<vera-icon src>` draws a later change of `src`, and development no longer says that it has two sources. It took the `<svg>` the server drew for one of the page's own. As with every element, a page that serves icons wires `hydration` (`@verajs/renderer/hydration`): without it the icon now stands there twice, where before the served one stood alone and never changed.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.

## 0.1.1

### Patch Changes

- f4e8ceb: An icon by `src` is `1em` by `1em` unless the page sizes it. It had no size, so an engine drew it 300 by 150.
- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
