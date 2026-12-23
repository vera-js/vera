---
'@vera-components/color-picker': patch
---

An OKLCH area: `import '@vera-components/color-picker/oklch'` in place of the plain entry, and `space="oklch"` on the element. Across is chroma and up is lightness, so equal steps look about equal; what sRGB does not have at a hue is hatched, and a point there gives the nearest color of its lightness, which is where the thumb stands.
