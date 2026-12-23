---
'@verajs/ssr': patch
---

A spread's keys win on the server over an attribute written after it in the tag, as they do in a client render: `<p ${spread({ title: null })} title="b">` is served with no `title`, and `'?hidden': false` takes away a `hidden` written later. An attribute written before a binding of its name wins with a spread in the tag too. Two attributes written with no space between them are served apart when the first writes nothing: `<p lang="${null}"id="b">` was served as `<pid="b">`. In a tag that holds a spread or a ref, the written attributes are served before it, so their order can change.
