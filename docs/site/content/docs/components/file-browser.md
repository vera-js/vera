---
title: File browser
entry-id: verbfilebr
entry-type: component
status: published
summary: Folders and files that people open, find, move, rename, delete and upload.
package: file-browser
demo: file-browser
---
## Write it

Write the element, and give it a `source` in your script. The element holds no files and sends no requests. It asks your source.

```html
<vera-file-browser></vera-file-browser>
```

```js
const browser = document.querySelector('vera-file-browser');
browser.source = {
  list: async (folder) =>
    folder === ''
      ? [
          { path: 'Notes/', name: 'Notes', folder: true },
          { path: 'README.md', name: 'README.md', folder: false, size: 4300, date: '2026-06-01' },
        ]
      : [],
};
```

- `list` gets a folder's path and answers with what is in it. The top folder is `''`.
- A folder's path always ends in `/`. A file's never does.

## Open a file

A double press or Enter opens a folder. For a file you get `filebrowseropen`, and what happens next is up to you.

```js
browser.addEventListener('filebrowseropen', ({ detail }) => {
  console.log(detail.item.path);
});
```

## Let people change files

Add a method to the source, and its button, key and menu item appear.

- `create(to, name, { folder })`, where `folder` is true for a folder and false for a file
- `rename(path, name)` and `move(paths, to)`, which answer with pairs of old and new paths: `[[from, to]]`
- `copy(paths, to)`
- `remove(paths)`, and `restore(token)` to undo it. The token is what `remove` answered. Without `restore`, people are asked first.
- `upload(file, to, { signal, onprogress, conflict })`

To refuse, throw an `Error`. People see its message. Your server must still check each request.

## Choose what shows

`path` is the open folder, `layout="grid"` shows a grid, and `sort` is `name`, `size` or `date`, with `-` before it to turn it around. The element writes them as people work. `filebrowserpath` tells you when the folder changes.

## Know what it can't do

- With no script there is nothing to see. Give such a page a plain list of links.
- It shows no previews of files.
- If you add files another way, call `browser.refresh()`.
