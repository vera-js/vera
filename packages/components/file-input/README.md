# @vera-components/file-input

Your own `<input type="file">` as a drop zone, by a mark on the box around it, with a list of the chosen files, remove buttons, image previews and checked limits. It uploads nothing. The tag,
`<vera-file-input>`, does the same in the box's place.

Tested in Chromium, Firefox and WebKit. **Not tested:** phones, screen readers, and a file dragged in from the desktop by hand.

<!-- recipe -->
```js
import '@vera-components/file-input/plain';

document.body.innerHTML = `
  <div data-vera-file-input data-vera-max-size="5MB" data-vera-max-files="3" data-vera-previews>
    <label>Photos, up to 3 of 5 MB <input type="file" name="photos" accept="image/*" multiple></label>
  </div>`;
```

## On your own box

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/file-input/dist/vera-file-input.css" />`, or import `@vera-components/file-input/file-input.css` with a
bundler. The import adds the rest, with no core, a frame after the box is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a drop beside the input before that is the browser's own: call `adopt(document)`, from the same import, after you add one.

| `<vera-file-input>` | On your own box |
| --- | --- |
| around the input | `data-vera-file-input` on a `<div>`, or any element of yours that is around it |
| `max-size`, `max-files` | `data-vera-max-size`, `data-vera-max-files` |
| `append`, `previews` | `data-vera-append`, `data-vera-previews`. `"false"` is neither, as a framework writes it |
| `remove-label`, `size-message` and every other word | the same with `data-vera-` before it: `data-vera-remove-label` |
| the events, from the element | the same, from the box |
| `data-dragging` on it, `data-invalid` on a row | `data-vera-dragging`, `data-vera-invalid` |
| `data-vera-look="none"` | the same |
| works in any shadow root | link `file-input.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**The input is yours.** It is read where it is and never moved, copied or made, it stays in sight, and it is the keyboard's
and the screen reader's way in: everything a drop does, its own button does. With no script it is a file input. Its `files`
are the one truth: submit, `required`, reset and `disabled` (a disabled fieldset's too) are the platform's. A form that
submits files needs `method="post" enctype="multipart/form-data"`.

**Dropping** anywhere on the element chooses the files and fires `input` and `change` on the input, as a pick does. A drop on a
disabled one does nothing, and does not open the file. Several files dropped where one is taken, or a folder where the input
has no `webkitdirectory`, change nothing: the reason is shown (the `refusal` part) and announced. With `webkitdirectory` a
dropped folder is opened and every file in it chosen. Dropped on the input itself it is left to the browser, which keeps each
file's path; dropped beside it the path is lost. A drop that misses the element is the page's: the browser may open the file.

**`append`**, with `multiple`: a pick or a drop joins what is chosen, each file once. Without it, it replaces it.

**Limits.** `accept`, `max-size` (`"5MB"`, `"500 kB"`, or bytes; a thousand apart) and `max-files`. A file over a limit stays in
the list with its reason, and the input has a custom validity message, so the form is not submitted and a `<vera-field>` shows
it. A message you set with `setCustomValidity` is left alone while it stands. `accept` is compared by extension and by the type
the system gives the file; a file with no known type passes any type. Check on the server too.

**The list** is made after your markup at the first file, or is an empty `<ul data-vera-part="list">` of yours, left to the
element to fill. Names are text, never HTML. Sizes follow the nearest `lang`, read again when the host's own changes, not an ancestor's. Removing one moves focus to the next file's button, then the
previous one's, then the input. `previews` shows image files through object URLs, each given back when its file goes, on a reset
and when the element leaves. A page with a Content-Security-Policy needs `img-src blob:`.

**Events.** `fileinputchange` after any change (`added`, `removed`, each `{ file, row }`, and `reason`); `beforefileinputdrop` and
`beforefileinputremove` before one, cancelable. One announcement per pick, drop or removal, and none for a reset or a script.

**Not served: a file pasted from the clipboard** (FilePond takes one). Files come by the picker or a drop.

**Progress is yours.** The row is a list item you may add to, kept while its file is chosen:

```js
element.addEventListener('fileinputchange', ({ detail }) => {
  for (const { file, row } of detail.added) {
    const bar = document.createElement('vera-progress');
    const progress = document.createElement('progress');
    progress.max = file.size;
    progress.value = 0;
    progress.setAttribute('aria-label', `Uploading ${file.name}`);
    bar.append(progress);
    row.append(bar);
    startUpload(file, (sent) => (progress.value = sent)); // your own
  }
  for (const { file } of detail.removed) cancelUpload(file); // your own
});
```

**What is not followed.** A script's `input.files = …` or `input.value = ''` fires no event: the list follows at the next change, or
at once if you dispatch `change`. Where an engine cannot make a `DataTransfer` (Safari before 14.1, by MDN), there is no drop zone
and there are no remove buttons.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. Shared tokens only, `data-dragging` on the element while files are over it, `data-invalid` on a row,
and `data-vera-look="none"` on the element drops it all. Every string is an attribute (`remove-label`, `size-message`, …). A `:has()` of your own on the body, as `body:has(dialog:modal) .x`, makes Chrome restyle all that it names each time one of these inputs is disabled: let it name few elements, or put a class on the body ([why](https://github.com/vera-js/vera/blob/main/docs/features/performance.md#a-has-of-your-own-on-the-body)).

**With no look of ours.** `import '@vera-components/file-input/structure'` in place of `@vera-components/file-input` registers the same element with dropping, the limits, the list of files, the words and the value of the form, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/file-input/file-input.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the whole element as a place to drop: an edge, a height, and `[data-dragging]` on it while a file is over it, by more than a color. A file's row, `[data-vera-part="file"]`, and one over a limit, `[data-invalid]`. The remove button's sign: `[data-vera-part="remove"]` is empty, with a name for a screen reader, so give it a `::before`, or it cannot be seen, and 24 × 24 CSS px at least. A size for `[data-vera-part="preview"]`, which is the image at its own size. A color for `[data-vera-part="reason"]` and `[data-vera-part="refusal"]`.

## The tag, `<vera-file-input>`

```js
import '@vera-components/file-input';

document.body.innerHTML = `
  <vera-file-input max-size="5MB" max-files="3" previews>
    <label>Photos, up to 3 of 5 MB <input type="file" name="photos" accept="image/*" multiple></label>
  </vera-file-input>`;
```

## As one file you can edit

`@vera-components/file-input/kit` is `<vera-file-input>` as one readable file, `kit/vera-file-input.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/file-input/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/file-input/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-file-input>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/file-input/behavior` and `@vera-components/file-input/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/file-input` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
