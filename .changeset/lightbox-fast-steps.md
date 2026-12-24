---
'@vera-components/lightbox': patch
---

Every press of an arrow key and of the previous and next buttons counts. One made while the pictures were still sliding asked for the picture already on its way, so of two quick presses one was lost. Now it goes on from the picture the list is sliding to. A finger or the wheel on the list takes over, and `lightboxchange` still fires once, where the list comes to rest.
