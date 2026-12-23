# @vera-components/tabs

## 0.1.1

### Patch Changes

- e7ad9c4: A part with `hidden` set is hidden. The sheet's own display had kept these on the page: a chip group and its list, a list of tabs, a pagination's form, a summary, an avatar's picture and a dialog's handle.
- e7ad9c4: A scroll that brings a row or a tab to the edge shows all of it. WebKit and Chromium keep a scroll to whole pixels, so it could stay cut by up to a pixel.
- e7ad9c4: A panel, or a list whose rows hold controls, takes focus itself when Tab would stop on none of them: a disabled control or one with `tabindex="-1"` no longer counts.
- 968aa78: The README and the descriptions say that `findable` is turned off by the word "false", as an attribute or a property.
- 074a47b: A panel you fill as its tab is shown, or later, is no Tab stop of its own once it holds a control; it kept the `tabindex="0"` that an empty one gets.
- c56ccab: A list of tabs that comes after the element, or takes another's place, is served. It was found once, as the element was set up.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
