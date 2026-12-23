---
title: Image
entry-id: verbimage1
entry-type: component
status: published
summary: Shows something in place of a picture while it loads, and when it fails.
package: image
---
## Write it

Put your own `<img>` in a `<span data-vera-image>`, with a fallback beside it. The picture here is broken on purpose, so you can see the fallback.

```html
<span data-vera-image>
  <img src="data:image/png;base64,AAAA" alt="The harbor" width="300" height="200">
  <span data-vera-part="fallback" aria-hidden="true" hidden>Photo unavailable</span>
</span>
```

- Write the fallback `hidden`. It shows only if the picture fails.
- Give the image its `width` and `height`, so the page doesn't move when it loads.
- The image keeps its `alt`, so a screen reader still says it. That is why the fallback has `aria-hidden="true"`.

If the fallback holds a button, such as one to try again, leave `aria-hidden` out.

## Show something while it loads

A plain color shows until the picture is there. To show a tiny copy of it instead, set `--vera-image-placeholder` in your CSS.

```css
.harbor { --vera-image-placeholder: url(tiny.webp); }
```

Put the class on the `<span data-vera-image>`. The placeholder goes away once the picture has loaded.

## Know how it went

The value of `data-vera-image` becomes `loaded` or `failed`. You can use it in your CSS.

There is no event of its own. Listen for `load` and `error` on the `<img>`, as usual.

## Try another picture

Set a new `src` on the image. If it loads, the fallback goes away.

## Know what would surprise you

- With no fallback, the browser shows the `alt` in its own way.
- Round the corners of the image yourself, and of the `<span>` too if it has a placeholder.
- In a shadow root, call `adopt(root)` from the package once.
- `data-vera-look="none"` drops the look. The fallback still works.

For a person's picture, use an [avatar](/docs/components/avatar).
