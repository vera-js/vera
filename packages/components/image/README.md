# @vera-components/image

`[data-vera-image]`: a placeholder behind the `<img>` you write and a fallback over it when it fails, with no element of its
own and nothing per image.

<!-- recipe -->
```js
import '@vera-components/image';

document.body.innerHTML = `
  <span data-vera-image style="--vera-image-placeholder:url(tiny.webp)">
    <img src="photo.jpg" alt="The harbor" width="800" height="600">
    <span data-vera-part="fallback" aria-hidden="true" hidden>Photo unavailable</span>
  </span>`;
```

- **The placeholder** is `--vera-image-placeholder`, or a plain fill without it. A strict Content-Security-Policy refuses a
  `style` attribute: set the property in a class. It goes once the image has loaded, so a transparent picture has nothing
  behind it. Before the script runs it shows while the image loads.
- **Give the image `width` and `height`**, so the box has its size from the start.
- **When it fails**, the box's `data-vera-image` is `failed` (`loaded` when it works) and `data-vera-part="fallback"` is shown
  over it. The image keeps its `alt` as its name, so give the fallback `aria-hidden="true"` unless it holds a control. With no
  fallback the browser shows the `alt`. A new `src` that loads takes the fallback away; while it
  loads, the state stays as it was, with no placeholder after a picture that had loaded.
- **Images that ended before the script** are read when it loads. One that loaded or failed outside the page and was then put in
  it fires nothing there: call `adopt(root)` again to read it.
- **Rounding the corners** is yours: round the image, and the box if it has a placeholder. The box clips nothing, so a link inside
  keeps its focus ring.
- **In a shadow root**, call `adopt(root)` for the look and the events. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look; the fallback still works.

**The look as a file.** `@vera-components/image/image.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.
