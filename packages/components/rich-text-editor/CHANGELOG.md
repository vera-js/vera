# @vera-components/rich-text-editor

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 839db23: An editor in a frame that the page takes out, or in a window that is closed, ends with it. In Chromium it reported a ResizeObserver error at every frame from then on.
- d9ece4e: Undo goes on where the element moves to another window, or is taken out and put back, with the same text in it.
- a65f8ec: A form around the editor hears one `input` for a change, from the textarea. The browser's own event for the editable area came to it as well, with no value to read: in every browser for the rich text editor, in Firefox and Safari for the other two.
- 4f53eab: A value your script writes on the textarea while the editor has focus is no longer lost at the next letter: the script's text and the typed one are both kept, each an undo step of its own, and `change` is told only for what the person changed. Where the editor would lose part of such a value, the textarea takes its place back with that value in it, as at the load.
- 1e1cf29: Moving the editor's element leaves no empty box behind: one of the editor's size stayed beside the textarea, one more at each move.
- f0aae01: `move-down` (Alt+Down) moves blocks below the last one when the selection ends at the very start of that last block. It threw, and nothing moved.
- e7ad9c4: A scroll that brings a row or a tab to the edge shows all of it. WebKit and Chromium keep a scroll to whole pixels, so it could stay cut by up to a pixel.
