---
'@vera-components/markdown-editor': patch
---

With `symbols="never"`, signs that are typed stay as typed: `2*3*4` lost its stars, and `2024. A year` became a list. Where Markdown would read a sign, a `\` is written before it, out of sight. `**bold**`, `*italic*`, `~~struck~~`, code, `- `, `1. `, `# ` and `---` turn when they are finished, and one undo brings the signs back.
