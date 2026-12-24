---
'@verajs/hooks': patch
'@vera-components/color-picker': patch
'@vera-components/combobox': patch
'@vera-components/dialog': patch
'@vera-components/gradient-editor': patch
'@vera-components/image-cropper': patch
'@vera-components/kanban': patch
'@vera-components/mention-input': patch
'@vera-components/resizer': patch
'@vera-components/scheduler': patch
'@vera-components/select': patch
'@vera-components/signature-pad': patch
'@vera-components/sortable-list': patch
'@vera-components/split-view': patch
'@vera-components/table': patch
---

The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.
