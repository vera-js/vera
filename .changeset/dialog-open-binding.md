---
'@vera-components/dialog': patch
---

The README's way to bind `open` opened the dialog when the value was `false`: it now shows the forms that work, `?open=${isOpen}` in a template and `open={isOpen ? '' : null}` in JSX.
