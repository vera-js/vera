---
'@vera-components/select': patch
---

A select has a search input only where something is searched: with `searchable`, `creatable` or `remote`. Until now every select had one, hidden, and with `light` it was in your page, so `form.querySelector('input')` could find it before your own. **A page that reached for `[part="search"]` in a select with none of the three finds nothing there now;** it was hidden and did nothing.

As the list closes, by a choice or by Escape, the focus goes to the trigger only from in the select, from nowhere, or from a box around the select. A `change` or `toggle` listener that moves it, to the next field for one, keeps it there, and so does a field that had it all along.
