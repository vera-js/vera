# @vera-components/relative-time

## 0.1.4

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.1.3

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.1.2

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.1.1

### Patch Changes

- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- 44e3a58: The first `<vera-relative-time>` of a page was kept in memory after it left the page, for as long as another relative time was still followed: in the production build the page's one listener was made where it held that element. It holds the document alone now.
- 65f695a: A mark on your own `<time>` does what `<vera-relative-time>` does around it: `<time datetime="2026-12-02T10:00:00Z" data-vera-relative-time>December 2, 2026</time>` with `@vera-components/relative-time/plain`, and no core. `<vera-relative-time>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
