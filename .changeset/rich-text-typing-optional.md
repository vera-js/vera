---
'@vera-components/rich-text-editor': minor
---

**Breaking:** `prosemirror-inputrules` is an optional peer dependency, which npm no longer installs by itself. A page that uses the `./typing` entry adds it: `npm install prosemirror-inputrules`. The other entries never read it.
