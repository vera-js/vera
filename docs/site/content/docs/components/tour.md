---
title: Tour
entry-id: verctour01
entry-type: component
status: published
summary: Notes that lead people through the parts of a page, one at a time.
package: tour
---
## Write it

Write the steps as a list. In each one, a link marked `target` points at the part of the page it is about.

```html
<button id="export">Export</button>
<input id="find" aria-label="Find">
<vera-tour>
  <details>
    <summary>Show me around</summary>
    <ol>
      <li><h3>Your data</h3><p>Take it with you as a file.</p><a href="#export" data-vera-part="target">Go to Export</a></li>
      <li><h3>Find anything</h3><p>Names and notes.</p><a href="#find" data-vera-part="target">Go to Find</a></li>
    </ol>
  </details>
  <button type="button" data-vera-part="start" hidden>Take the tour</button>
</vera-tour>
```

- Start each step with a heading. It gives the step its name, and focus goes there.
- Write the start button `hidden`, outside the `<details>`. It shows once it works.
- Before the script runs, the steps are a list that people can read.

The page stays in use during the tour. Escape ends it.

## Start it from your code

Call `start()` on the element, or `start(1)` for the second step. `end()` stops it.

It never starts by itself, and it doesn't remember who has seen it. Keep that in your own code.

## Get the page ready for a step

`beforetourstep` comes before each step, with `index` and `step` in `detail`. Open the tab or menu that the step is about there. If that takes time, cancel the event, and call `start(index)` when you are ready.

If the target isn't on the page or can't be seen, the step shows in the middle of the window.

## Know when it ends

`tourend` has a `reason` in `detail`: `done`, `close`, `escape` or `script`.

## Choose the side

`placement` is `bottom`, `top`, `start` or `end`. `data-placement` on a step changes it for that step. If there is no room, another side is used.

## Let people type during a step

Add `data-stay-in` to the step. Focus then goes to the target, and a screen reader hears the text.

## Change the words

`previous-text`, `next-text`, `done-text` and `close-text` name the buttons. `count-message` is the count, such as `Step {number} of {count}`.
