---
'@vera-components/tree': patch
---

In the `./kit` file, the field of a rename in a tree with `selection="checkbox"` starts its text where the label's stood, behind the box, as the tag's own does. It stood 20 px before it. A copy of the file needs the rule by hand, as the last one of `static styles`:

```css
:host([selection="checkbox"]) [data-vera-part="tree"] [role="treeitem"][aria-checked] > [data-vera-part="rename"] {
  max-inline-size: calc(100% - 2.5em - 1px);
  margin-inline-start: calc(2.5em + 1px);
}
```
