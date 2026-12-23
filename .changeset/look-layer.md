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
---

In a document a component's look is now in the cascade layer `vera`, so your own CSS changes it more easily.

- A class of a layered framework changes a look once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. Without that line `vera` comes last and the look wins over the utilities, as it did before.
- **Breaking:** any rule of yours in no layer now wins over a look, a `* { padding: 0 }` or a `:where()` one too, which used to lose to it. Put a reset in a layer stated first to keep the looks as they were: `@layer reset, vera;`.
- What a component needs to work, such as where a popup or a dragged part stands, is in no layer, and stays with `data-vera-look="none"`.
- In a shadow root nothing changes.
