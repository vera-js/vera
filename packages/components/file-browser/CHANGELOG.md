# @vera-components/file-browser

## 0.1.1

### Patch Changes

- 8b9324b: A page's reset (`* { margin: 0 }`) leaves the dialogs in the middle of the window, and the file browser's in a frame.
- 656271b: A branch with nothing in it looks and acts as a leaf: it has no arrow and no `aria-expanded` (it had both), `expand` answers `false` for it, and it is still a place to move items into. With its first item it is an open branch. A lazy branch that has yet to load is as it was, and one that loaded nothing is such a leaf. The file browser's `refresh()` still reads a folder again that had no folder in it.
