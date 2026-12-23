---
title: File input
entry-id: verafilein
entry-type: component
status: published
summary: A file field that takes dropped files and lists what was chosen.
package: file-input
---
## Write it

Put your own `<input type="file">` and its label inside `<vera-file-input>`.

```html
<vera-file-input max-size="5MB" max-files="3" previews>
  <label>Photos, up to 3 of 5 MB <input type="file" name="photos" accept="image/*" multiple></label>
</vera-file-input>
```

- People can press the input or drop files anywhere on the element.
- Each chosen file is listed with a button that removes it.
- `previews` shows small pictures of image files.

It uploads nothing by itself. The files are in the input, and your form sends them. The form needs `method="post" enctype="multipart/form-data"`.

## Limit what people choose

`accept` on the input sets the types. `max-size` and `max-files` go on `<vera-file-input>`. Write a size as `5MB`, `500 kB`, or a number of bytes.

A file that breaks a limit stays in the list with the reason, and the form can't be sent until it is removed. Check the files on your server too.

## Let people add more files

A second pick replaces the first. With `append` it adds to it. The input needs `multiple`.

```html
<vera-file-input previews append max-size="2MB" max-files="3">
  <label>Photos, up to 3 of 2 MB <input type="file" name="photos" accept="image/*" multiple></label>
</vera-file-input>
```

## Show how an upload is going

`fileinputchange` tells you which files came and went. Each one has its `row` in the list, and you can add to it. This example also needs the [progress](/docs/components/progress) package. `startUpload` and `cancelUpload` are your own functions.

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

## Know the limits

- If your code changes the input's files, send a `change` event on the input so that the list follows.
- If your page has a Content Security Policy, `previews` needs `img-src blob:`.
- Files can't be pasted.
