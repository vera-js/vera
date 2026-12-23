# @vera-components/hover-card

## 0.1.1

### Patch Changes

- 8161cc1: The package ships its public names as data, `components.json`: attributes with their words, functions, events, parts, states, tokens and entries, for a tool to read. `package.json` names it at `vera.surface`.
- 998ff70: Escape goes on to the page where only the pointer opened the tooltip or the card, over the page itself. It was taken there, so a page's own Escape needed a second press. In a dialog or a popover, and where the focus opened it, the first Escape is still its own. Its distance to the trigger has no specificity, so a class of yours changes it.
