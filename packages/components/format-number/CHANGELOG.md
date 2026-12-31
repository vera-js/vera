# @vera-components/format-number

## 0.1.2

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.1.1

### Patch Changes

- 65f695a: A mark on your own `<data>` does what `<vera-format-number>` does around it: `<data value="1234.5" data-vera-format-number data-vera-currency="EUR">1234.50 EUR</data>` with `@vera-components/format-number/plain`, and no core. `<vera-format-number>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
