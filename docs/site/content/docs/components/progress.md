---
title: Progress
entry-id: veraprogre
entry-type: component
status: published
summary: A bar or a ring that shows how much of a task is done.
package: progress
---
## Write it

Put your own `<progress>` inside `<vera-progress>`, and give it a label.

```html
<vera-progress done-label="Upload complete">
  <label for="upload">Upload</label> <span data-vera-part="value"></span>
  <progress id="upload" value="0" max="100"></progress>
</vera-progress>
```

- The empty `value` part is filled with the percentage. Leave it out if you don't want one.
- Keep that part out of the `<label>`, or it becomes part of the bar's name.
- `done-label` is said once by a screen reader when the bar is full. The steps before it are not announced.

## Move it

Set `value` on your `<progress>`.

```js
document.querySelector('#upload').value = 38;
```

## Show that you don't know yet

Leave `value` out.

```html
<vera-progress><progress aria-label="Preparing"></progress></vera-progress>
```

To go back to this state later, call `removeAttribute('value')`. Setting `value` to `null` gives 0 instead.

## Make it a ring

```html
<vera-progress shape="circle"><progress aria-label="Backup" value="0.7"></progress></vera-progress>
```

## Show that it failed

`variant="danger"` adds stripes and a color. Say what went wrong in words too.

```html
<vera-progress variant="danger"><progress aria-label="Failed at 60%" value="0.6"></progress></vera-progress>
```

## Show how much is ready

For a video, `buffer` draws a lighter fill behind the value. It uses the same scale as the bar, and works on a bar only.

```html
<vera-progress buffer="70"><progress aria-label="Video" value="30" max="100"></progress></vera-progress>
```

## Change the size

`scale` is `sm`, `md` or `lg`. A bar fills the width of its box. Set a `width` on the `<progress>` to make it shorter.
