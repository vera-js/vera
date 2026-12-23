# @vera-components/badge

`[data-vera-badge]`: a small label on the markup you write, in a tone, soft, solid or outline, sized to the text around it.

<!-- recipe -->
```js
import '@vera-components/badge';

document.body.innerHTML = `
  <h2>Releases <span data-vera-badge="accent">New</span></h2>
  <p>Build <span data-vera-badge="success" data-vera-badge-variant="solid">Passed</span>
     Tests <span data-vera-badge="danger" data-vera-badge-variant="outline">3 failed</span>
     Inbox <span data-vera-badge>12</span></p>`;
```

Importing it adopts the look once into the document; `adopt(root)` adopts it into a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets.

- **The tone** is the attribute's value: `accent`, `success`, `warning`, `danger`, anything else neutral. They are the shared
  tokens (`--vera-accent`, `--vera-success`, `--vera-warning`, `--vera-danger`, `--vera-fg-muted`), so a page's theme sets them.
- **The variant** is `data-vera-badge-variant`: soft without it (a tint, with the tone as its text), `solid`, or `outline`.
- **Your own hue:** `--vera-badge-color` on the badge (an issue label's color) replaces the tone. Solid text is
  `--vera-accent-fg`, so check the contrast of a hue of your own.
- **Its size** follows the text around it: three quarters of it, 20px tall in 16px text. Digits are tabular, so a count that
  changes keeps its width.
- **It is text**, with no role. A badge that tells of something new (a count of unread messages) needs words a screen reader
  can hear, such as `aria-label` on what it sits in; if it changes while the page is open, that is your live region.
- **Forced colors** draw its edge in every variant. `data-vera-look="none"` on it, or around it, drops the look.

**The look as a file.** `@vera-components/badge/badge.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.
