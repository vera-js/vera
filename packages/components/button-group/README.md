# @vera-components/button-group

`[data-vera-button-group]`: buttons that belong together, attached, on the `role="group"` you write.

<!-- recipe -->
```js
import '@vera-components/button-group';

document.body.innerHTML = `
  <div role="group" aria-label="Formatting" data-vera-button-group data-vera-toggles>
    <button type="button" aria-pressed="false">Bold</button>
    <button type="button" aria-pressed="true">Italic</button>
  </div>`;
```

- **You write the group and its name.** Tab reaches each button, as in any row of buttons. For one tab stop and arrow keys,
  use `<vera-toolbar>`.
- **Attached:** a direct child, or the direct child of one (`<vera-button>`, a `<vera-menu>`'s trigger), when it is a
  `<button>`, an `<a>` or a `role="button"`. Nothing is clipped, so focus rings are whole.
  `data-vera-orientation="vertical"` stacks them.
- **`data-vera-toggles`**: a press flips an `aria-pressed` button, any number of them. It fires `beforebuttongrouptoggle`
  (cancelable), then `buttongrouptoggle`, on the button and bubbling, with `detail.on`. Leave it out where your framework
  renders `aria-pressed` from its own state. A pressed button of your own gets a tint and an edge of `--vera-accent` (an outline in `Highlight` in forced colors) and keeps its words' color (a page that sets both `background` and `box-shadow` on its buttons draws its own); a `<vera-button>` shows it by its own variant and fill. For one choice of many, use radio buttons, which submit with a form.
- **In a shadow root**, call `adopt(root)` once for the look (and, in a closed one, for the press). A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look.

**The look as a file.** `@vera-components/button-group/button-group.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## Split button

A main action with a menu of others beside it is a group around a button and `@vera-components/menu`. It needs no component of its own.

<!-- recipe -->
```js
import '@vera-components/button-group';
import '@vera-components/menu/plain';

document.body.innerHTML = `
  <form>
    <div role="group" aria-label="Save" data-vera-button-group>
      <button type="submit">Save</button>
      <button type="button" popovertarget="more-ways" aria-haspopup="menu" aria-label="More ways to save">▾</button>
      <div id="more-ways" popover data-vera-menu><button type="submit" name="as" value="draft">Save as draft</button></div>
    </div>
  </form>`;
```

Name the arrow button for what it opens, not "Menu". Tab reaches both. Keep the main action the same from visit to visit: one that
changes to the last choice made surprises.
