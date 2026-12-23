# @vera-components/color-picker

## 0.1.1

### Patch Changes

- 8536a43: An OKLCH area: `import '@vera-components/color-picker/oklch'` in place of the plain entry, and `space="oklch"` on the element. Across is chroma and up is lightness, so equal steps look about equal; what sRGB does not have at a hue is hatched, and a point there gives the nearest color of its lightness, which is where the thumb stands.
- 37b0eb1: Swatches: radio buttons of yours in a `<fieldset data-vera-part="swatches">` inside `<vera-color-picker>`, each with a color as its value. Choosing one writes it into the field with the events of a drag, and the one of the color there is stays checked.
- 5f63406: A little smaller, with nothing changed in how they work.
