---
'@vera-components/code-editor': patch
'@vera-components/markdown-editor': patch
---

Suggested changes, shown in the text and accepted or refused one by one or all at once: the new `./suggestions` entry has `suggestions()` for a plugin, `propose`, `setSuggestions`, `suggestionsOf`, `acceptSuggestion`, `refuseSuggestion` and `goToSuggestion`. The textarea's value has none of it until it is accepted.
