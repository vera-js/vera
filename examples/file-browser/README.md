# A file browser

Folders in a tree, the open folder as a list or a grid, a path, a search, and what people do with files. Made of
`vera-tree`, `vera-listbox`, `vera-menu` and the breadcrumb, with one script of at most 150 lines: copy it and change it.

```sh
npm run build            # once, from the repo root: the example serves the real bundles
npm run dev:components   # then open /examples/file-browser/ on the port it prints
```

| File | What it is |
| --- | --- |
| `index.html` | the markup and the import map |
| `browser.js` | the file browser: yours to copy |
| `files.js` | files held in the page, in place of a server: replace it with your requests |

## What it does

- A folder opens from the tree, the path, Enter or a double press. An answer that comes after another folder was asked for is thrown away.
- One press chooses, Ctrl or Cmd adds, Shift takes the range. F2 renames, Delete deletes, and a right press opens the same actions.
- Files are dragged into a folder of the tree, and folders are dragged inside it. Files from the desktop are dropped on the tree.
- Sorting by name, size or date keeps the choice and the focus. Folders come first, and numbers in names sort as numbers.

## What it leaves to you

Dropped files get an entry with their name; nothing is uploaded and no progress is shown. There are no thumbnails, no preview, no trash, no copy
and paste, no duplicate and no zip.
