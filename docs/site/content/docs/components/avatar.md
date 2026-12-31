---
title: Avatar
entry-id: veraavatar
entry-type: component
status: published
summary: A person's image, or their initials when there is no image.
package: avatar
---
## Write it

Put your own `<img>` inside `<vera-avatar>`, or give it a `name`.

```html
<vera-avatar><img src="/ada.jpg" alt="Ada Lovelace"></vera-avatar>
<vera-avatar name="Grace Hopper"></vera-avatar>
```

- With no image, or one that fails to load, it shows the initials.
- The initials come from `name`, or from the image's `alt`. If the `alt` is a sentence, write `name` too.
- Each name always gets the same color.

## Don't say the name twice

A screen reader reads the image's `alt`, or the `name` when there is no image. If the name is also written beside the avatar, keep the avatar silent:

- With an image, write `alt=""`, and put the name in `name` for the initials.
- With no image, put `aria-hidden="true"` on `<vera-avatar>`.

## Show a status

Put the status inside, with its word. The word becomes a dot at the corner, and a screen reader still reads it.

```html
<vera-avatar name="Alan Turing" scale="lg" shape="rounded">
  <span data-vera-part="status" data-status="online">Online</span>
</vera-avatar>
```

`data-status` is `online`, `away`, `busy` or `offline`. Each has a shape of its own, so it can be told apart without color.

## Change the size and shape

`scale` is `sm` or `lg`. For any other size, set `--vera-avatar-size`. `shape` is `circle`, `rounded` or `square`.

```html
<vera-avatar style="--vera-avatar-size: 5rem" name="Grace Hopper"></vera-avatar>
```

## Show initials while a slow image loads

Nothing covers an image while it loads. To show the initials after a wait, set `fallback-delay` in milliseconds.

```html
<vera-avatar fallback-delay="600" name="Ada Lovelace"><img src="/ada.jpg" alt="Ada Lovelace"></vera-avatar>
```
