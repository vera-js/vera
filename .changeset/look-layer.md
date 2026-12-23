---
'@vera-components/alert': minor
'@vera-components/avatar': minor
'@vera-components/avatar-group': minor
'@vera-components/badge': minor
'@vera-components/breadcrumb': minor
'@vera-components/button': minor
'@vera-components/button-group': minor
'@vera-components/calendar': minor
'@vera-components/card': minor
'@vera-components/carousel': minor
'@vera-components/checkbox': minor
'@vera-components/chip': minor
'@vera-components/chip-group': minor
'@vera-components/code': minor
'@vera-components/color-picker': minor
'@vera-components/color-swatch': minor
'@vera-components/combobox': minor
'@vera-components/command-palette': minor
'@vera-components/copy-button': minor
'@vera-components/data-grid': minor
'@vera-components/date-picker': minor
'@vera-components/dialog': minor
'@vera-components/disclosure': minor
'@vera-components/empty-state': minor
'@vera-components/error-summary': minor
'@vera-components/field': minor
'@vera-components/file-browser': minor
'@vera-components/file-input': minor
'@vera-components/gradient-editor': minor
'@vera-components/hover-card': minor
'@vera-components/image': minor
'@vera-components/image-cropper': minor
'@vera-components/inline-edit': minor
'@vera-components/input': minor
'@vera-components/kanban': minor
'@vera-components/kbd': minor
'@vera-components/lightbox': minor
'@vera-components/listbox': minor
'@vera-components/markdown-editor': minor
'@vera-components/mention-input': minor
'@vera-components/menu': minor
'@vera-components/menubar': minor
'@vera-components/meter': minor
'@vera-components/nav': minor
'@vera-components/notification-center': minor
'@vera-components/otp-input': minor
'@vera-components/pagination': minor
'@vera-components/popover': minor
'@vera-components/progress': minor
'@vera-components/radio-group': minor
'@vera-components/range': minor
'@vera-components/rating': minor
'@vera-components/repeater': minor
'@vera-components/resizer': minor
'@vera-components/scheduler': minor
'@vera-components/separator': minor
'@vera-components/signature-pad': minor
'@vera-components/skeleton': minor
'@vera-components/sortable-list': minor
'@vera-components/spinner': minor
'@vera-components/split-view': minor
'@vera-components/stat': minor
'@vera-components/steps': minor
'@vera-components/switch': minor
'@vera-components/table': patch
'@vera-components/tabs': minor
'@vera-components/tag-input': minor
'@vera-components/textarea': minor
'@vera-components/time-picker': minor
'@vera-components/timeline': minor
'@vera-components/toast': minor
'@vera-components/toc': minor
'@vera-components/toolbar': minor
'@vera-components/tooltip': minor
'@vera-components/tour': minor
'@vera-components/transfer-list': minor
'@vera-components/tree': minor
'@vera-components/virtual-list': minor
---

In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.

- A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
- **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
- **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
- Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
- In a shadow root nothing changes.
