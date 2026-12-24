---
'@vera-components/select': patch
---

A select has a search input only where something is searched: with `searchable`, `creatable` or `remote`. Until now every select had one, hidden, and with `light` it was in your page, so `form.querySelector('input')` could find it before your own. **A page that reached for `[part="search"]` in a select with none of the three finds nothing there now;** it was hidden and did nothing.

After a choice the focus goes back to the trigger only if it is still in the select, nowhere, or where it stood as the list opened. A `change` or `toggle` listener that moves it, to the next field for one, keeps it there.
