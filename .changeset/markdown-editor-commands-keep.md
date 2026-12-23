---
'@vera-components/markdown-editor': patch
---

`tasks` over lines where some are tasks already leaves those as they are, so a ticked one stays ticked. `heading` knows an underlined heading and takes its line of `===` or `---` off with the change. Neither they nor `quote` write in front matter. `insert()` of a text with Windows line breaks leaves the caret at its end.
