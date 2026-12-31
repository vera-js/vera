---
'@vera-components/image-cropper': minor
'@vera-components/lightbox': minor
'@vera-components/markdown-editor': minor
---

**Breaking: the names that said "picture" say "image".** The `<picture>` element is not meant and stays.

- **image-cropper:** the part `data-vera-part="picture"` is `data-vera-part="image"`, in your markup and your CSS. A copy of the `./kit` file needs it in its `static styles`, wherever `[data-vera-part="picture"]` stands.
- **lightbox:** `data-vera-href="picture"` on an action is `data-vera-href="image"`.
- **markdown-editor:** the entry `./pictures` is `./images`, its `pictures()` is `images()`, `PictureOptions` is `ImageOptions`, and what it draws is `data-vera-part="image"`. `./pictures` goes on for this version; the next minor drops it.

A development build names the new one wherever it meets an old one.
