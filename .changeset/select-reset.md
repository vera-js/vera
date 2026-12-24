---
'@vera-components/select': patch
---

A form's reset takes `<vera-select>` back to the value it was first drawn with, also where that was given as a property: `value="a"` in JSX, or `select.value = 'a'` before you append it. It went to nothing. An option that is `selected` in the markup still comes first, and a value written later is not a default, as in a native select.

With `value="a"` as an attribute, a reset now shows the option's name where the options came after the element, and still goes back to it once an option was added to the markup.
