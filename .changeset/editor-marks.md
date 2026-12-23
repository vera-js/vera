---
'@vera-components/code-editor': patch
'@vera-components/markdown-editor': patch
---

Marks on the words of a text, for comments, spelling or a checker's findings: the new `./marks` entry has `marks()` for a plugin, `setMarks`, `marksOf`, `goToMark` and `replaceMark`. They stay on their words while the text changes and are never in it.
