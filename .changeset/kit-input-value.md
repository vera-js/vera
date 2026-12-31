---
'@vera-components/input': patch
---

`./behavior` gives the element its `value` property, as the tag has it, so the `./kit` file has it too: reading it says the current text, and writing it shows in the field. Without it a value that a script or a framework set was lost: a field made by a script and filled before it was added to its form was sent empty, and one in the page's HTML was sent with its old text. A `value` in the HTML was right. A copy of the file has the property by the update of the package.
