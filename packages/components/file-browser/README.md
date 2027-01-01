# @vera-components/file-browser

`<vera-file-browser>`: the folders as a tree, the open folder as a list or a grid, its path, sorting, finding, and the acts your source has.

<!-- recipe -->
```js
import '@vera-components/file-browser';

document.body.innerHTML = '<vera-file-browser></vera-file-browser>';
const browser = document.querySelector('vera-file-browser');
browser.source = {
  list: async (folder) =>
    folder === ''
      ? [{ path: 'Notes/', name: 'Notes', folder: true }, { path: 'README.md', name: 'README.md', folder: false, size: 4300, date: '2026-06-01' }]
      : [],
};
browser.addEventListener('filebrowseropen', ({ detail }) => console.log(detail.item.path));
```

**The files are yours.** The element holds no file and sends no request: it asks one object, `source`. Only `list` is needed. A method that
is missing takes its act, its key and its menu item away.

| Method | Answers |
| --- | --- |
| `list(path, { signal })` | What is in the folder: `{ path, name, folder, size?, date?, thumbnail? }` each. |
| `create(folder, name, { folder: boolean })` | Nothing. A file, or a folder. |
| `rename(path, name)` | The pairs of what has another path now: `[[from, to]]`. |
| `move(paths, to)` | The pairs, or `{ moved, failed: [{ path, message }] }` where some did not go. |
| `copy(paths, to)` | Nothing. `to` can be the folder they are in: find a free name. |
| `remove(paths)` | Whatever `restore` needs to take it back. |
| `restore(token)` | Nothing. With it Delete does not ask first and shows Undo; without it Delete asks, with the focus on Cancel. |
| `upload(file, to, { signal, onprogress, conflict })` | Nothing. Call `onprogress` with a share from 0 to 1. `conflict` is `'replace'`, `'keep'` (both: find a free name) or null. |
| `can(action, items)` | Whether `'open'`, `'create'`, `'rename'`, `'move'`, `'copy'`, `'remove'` or `'upload'` may be done on these now. Asked as the menu opens, at a key and at a drag. For `'create'` and `'upload'` it is given the folder they go to, and for a paste what was cut or copied. |

- **A path is a string that only you read**, but for this: a folder's ends in `/`, the top is `''`, and what is before the last name is the folder around it.
- `date` is an ISO date (a day) or instant, `size` a number of bytes, `thumbnail` an address, loaded when it comes near the screen.
- **A folder's pair stands for all below it**, so the open folder, what is cut and the tree follow a folder that was moved or renamed.
- **Throw an `Error` to refuse.** Its message is shown, and the folders are read again.
- A name with a `/` in it is refused before you are asked.
- Acts run one at a time, in order. An answer for a folder the user has left is thrown away, and its `signal` is aborted.
- The first `source` loads. A later object is only used from then on, so a framework may make one at each render; `refresh()` reads again.

**What the user does**

| With | How |
| --- | --- |
| A press, Ctrl or Command, Shift | Chooses one, one more, a range. A double press or Enter opens. |
| A right press, Shift+F10 | The menu: Open, New file, New folder, Rename, Cut, Copy, Paste, Move to the folder above, Delete. |
| F2, Delete, Ctrl+X, Ctrl+C, Ctrl+V | The same acts. Escape forgets what was cut or copied. |
| Ctrl+Z, or Undo in the message | Takes the last deletion back, until another act. |
| A drag | From the contents into a folder of the tree or onto a folder among them, and inside the tree. With no drag: Cut and Paste. |

**Uploading**, where the source has `upload`: the Upload button, and files or folders dropped on the contents, on a folder in them, or on a folder of the
tree. Two go at a time, each with a bar and Cancel; one that failed stays with Retry. Where a name is there already the user is asked once for all
of them: replace, keep both or skip. A file in a dropped folder is sent with that folder in `to`, which may not be there yet. An empty folder is not
sent: only files are. Where a dropped FOLDER is there already the answer goes to each of its files, so "keep both" puts them beside those in that folder
and makes no second one. Each file has a row of its own while it waits, so thousands at once are thousands of rows. The folder is read again when the
last file of a drop has come. With no `upload` a drop
on the contents is refused; the rest of the page is the page's to guard. An element that is taken out aborts what is under way.

What is cut or copied is kept in the element: the clipboard is neither read nor written. A message stands until the next act or until it is
dismissed, by no clock.

**Attributes:** `path` (the open folder), `layout="grid"`, and `sort`: `name`, `size` or `date`, with `-` before it for descending. The
element writes them as the user works, so a page can keep them. Putting the folder in the page's address is the page's.

**Events**, on the element, bubbling: `filebrowserpath` `{ path }` after another folder is shown; `filebrowseropen` `{ item }` for a file, and
what that does is yours; `beforefilebrowseraction` `{ action, paths, to, before, files }`, cancelable, before the source is asked (`before` is always
null, and `files` is an upload's); `filebrowsererror` `{ action, error }`.

**Words.** Each has an attribute, English by default, listed in `custom-elements.json`. Those with `{count}` ask the plural form of the
language first: `removed-message-one`, `removed-message-few`.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops it. Below 36rem of its own width the folders stand above the contents.

**The icons are yours to style.** The folder and the file are shapes in the text color, each drawn as the `::before` of its part while the item has no `thumbnail`. Give them a color or a size, or
take the shape away and put your own image there, for every file or by the end of its path:

```css
[data-vera-part="folder"]::before { background: goldenrod; opacity: 1; }
[data-vera-part="file"]::before { inline-size: 1.5em; block-size: 1.5em; }
[data-path$=".pdf" i] > [data-vera-part="file"]::before { clip-path: none; background: url(/icons/pdf.svg) center / contain no-repeat; opacity: 1; }
```

A change of `background` to a color keeps the shape. `data-vera-look="none"` keeps the icons.

**What a page downloads.** It is made of `<vera-tree>`, `<vera-listbox>`, `<vera-menu>` and the breadcrumb, each its own package. Under a tag of
your own (`./element`), import those yourself.

**Not in it:** previews, an order of the user's own inside a folder, and a list drawn in parts for a very long folder. With no script
there is nothing to see: the source is an object of the page's script. Give such a page a plain list of links.

**Not tested:** a screen reader, touch, and Safari on a phone. A row's size and date are read as its description and not as columns.

## As one file you can edit

`@vera-components/file-browser/kit` is `<vera-file-browser>` as one readable file, `kit/vera-file-browser.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/file-browser/behavior`. Import it as it is, or copy it into your project and change it there. It imports the same file of what it uses: `@vera-components/listbox/kit`, `@vera-components/menu/kit`, `@vera-components/tree/kit`.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/file-browser/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-file-browser>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/hooks/roving-focus`, `@verajs/hooks/typeahead`, `@verajs/styles`, `@vera-components/file-browser/behavior`, `@vera-components/file-browser/kit`, `@vera-components/breadcrumb`, `@vera-components/listbox/behavior`, `@vera-components/listbox/kit`, `@vera-components/menu/behavior`, `@vera-components/menu/kit`, `@vera-components/tree/behavior` and `@vera-components/tree/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/file-browser` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
