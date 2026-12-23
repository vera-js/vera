# @vera-components/combobox

## 0.1.1

### Patch Changes

- 4385ebb: `complete-inline`: after a letter typed at the end of the text, the rest of the first suggestion that starts with it is added and selected, so the next letter replaces it. Enter, Tab and leaving the input keep it; Escape and Backspace drop it.
- fd96342: Groups: an `<optgroup label>` in the datalist is a named group with a heading in the list. A group with no match is not shown, and a heading is no row: the arrows go past it and it is not counted.
- b89f488: `strict`, in Firefox: after a refused submit, a choice from the list left the browser's message up over it, and a press on the rows under the message did nothing. The field is now valid as the choice is made, so the message goes.
- e7ad9c4: A scroll that brings a row or a tab to the edge shows all of it. WebKit and Chromium keep a scroll to whole pixels, so it could stay cut by up to a pixel.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
