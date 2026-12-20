---
'@verajs/ssr': patch
'@verajs/directives': patch
---

A quoted value in a diagnostic or a thrown message shows every character it holds. `JSON.stringify` escaped the controls below U+0020 but left DEL and the controls U+0080–U+009F, the zero-width and directional marks, the line and paragraph separators, the embedding, override and isolate controls, the invisible operators, the byte-order mark, the characters that render blank or join unseen (the soft hyphen, the grapheme joiner, the Hangul fillers, the Khmer inherent vowels, the Mongolian vowel separator) and the tag characters U+E0000–U+E007F raw, so a crafted name (`"report\u202Egpj.exe"`) could display as a different one in a terminal, a log or a page, and a tag run could carry a hidden string after a visible one. Each is now written as `\uXXXX`, a tag as both halves of its surrogate pair; ordinary text, accented and CJK included, is unchanged.
