---
'@vera-components/image-cropper': minor
'@vera-components/lightbox': minor
'@vera-components/markdown-editor': minor
---

**Breaking: the names that said "picture" say "image".** The `<picture>` element is not meant and stays.

- **image-cropper:** the part `data-vera-part="picture"` is `data-vera-part="image"`, in your markup and your CSS. A copy of the `./kit` file needs it in its `static styles`, wherever `[data-vera-part="picture"]` stands.
- **lightbox:** `data-vera-href="picture"` on an action is `data-vera-href="image"`.
- **markdown-editor:** the entry `./pictures` is `./images`, its `pictures()` is `images()`, `PictureOptions` is `ImageOptions`, and what it draws is `data-vera-part="image"`. `./pictures` is gone.

In the first two a development build says so where it meets an old name. With the old one the cropper makes no crop, so change the markup of your pages in the same step as the package.
