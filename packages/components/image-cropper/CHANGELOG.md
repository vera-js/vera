# @vera-components/image-cropper

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 744b5d8: Two fingers on the picture of `<vera-image-cropper>` zoom the crop about the point between them, and take it along as they move. The page's own pinch zoom is off over the picture, and one finger scrolls as before.
- 0f2ec90: Turning by quarters: write a number field `data-vera-part="turn"` and buttons `turn-left` and `turn-right`. The crop's four numbers are then of the picture as it is turned, the preview and `toFile` follow, and the five numbers served again show the same crop.
