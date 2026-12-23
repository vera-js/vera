---
title: Kbd
entry-id: verbkbd001
entry-type: component
status: published
summary: A keyboard shortcut, written the way the reader's own computer writes it.
package: kbd
---
## Write it

Write the shortcut in `keys`, with `+` between the keys.

```html
<p>Search with <vera-kbd keys="Mod+K"></vera-kbd>.</p>
```

- `Mod` is Command on Apple devices and Ctrl on others. So this shows ⌘K or Ctrl+K.
- Upper or lower case makes no difference, and neither does the order of keys such as Ctrl and Shift.
- A screen reader hears the words, such as "Command", not the signs.

It only shows a shortcut. Your own code must listen for the keys.

## Name the keys

- Keys to hold: `Mod`, `Ctrl`, `Alt`, `Shift` and `Meta`.
- Other keys: `Enter`, `Escape`, `Tab`, `Space`, `Backspace`, `Delete`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `PageUp`, `PageDown`, and `F1` and the rest.
- `Plus` is the + key itself.
- A letter shows as its capital. Anything else shows as you wrote it.

```html
<vera-kbd keys="Alt+ArrowUp"></vera-kbd> <vera-kbd keys="Mod+/"></vera-kbd>
```

## Show keys pressed one after the other

Use one element for each step, with your own word between.

```html
<vera-kbd keys="G"></vera-kbd> then <vera-kbd keys="I"></vera-kbd>
```

## Show one platform

`platform` is `apple`, `windows` or `other`. Use it on a page that shows more than one.

```html
<vera-kbd keys="Mod+Shift+P" platform="apple"></vera-kbd>
<vera-kbd keys="Mod+Shift+P" platform="windows"></vera-kbd>
```

A server can't know the reader's computer, so it writes the words. On an Apple device they change to signs when the script runs.

## Get the text alone

For a `title` or a message, take the text from the package's `element` entry.

```js
import { platformOf, spellKeys } from '@vera-components/kbd/element';

const platform = platformOf(navigator);
const text = spellKeys('Mod+Shift+K', platform)
  .map((key) => key.text)
  .join(platform === 'apple' ? '' : '+');
```
