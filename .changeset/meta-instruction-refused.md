---
'@verajs/renderer': patch
'@verajs/lite': patch
'@verajs/static': patch
'@verajs/ssr': patch
---

A bound value no longer reaches a `<meta>`'s instruction. An `http-equiv` makes a `<meta>` an instruction to the browser,
and its `content` is then the instruction: a refresh's `0;url=…` navigates with no click. A bound `http-equiv`
(`.httpEquiv`) is refused, and so is a bound `content` on a `<meta>` whose tag has an `http-equiv`, written before or after
it, in any case. The renderer and `spread` ignore the binding, `@verajs/lite` and `@verajs/static` do not write it, and
`@verajs/ssr` never serves it, from a template or a spread; development names it `meta-instruction`. The directives pack
already refuses the same. `@verajs/lite` refuses a little more, to stay small: any `.`/`!` binding on a `<meta>`, any bound
attribute on one with an `http-equiv`, and a bound `http-equiv` on any element; its bundle is a few bytes smaller, not larger. `<meta name="description" content=${…}>` still binds, and an instruction written in the template
is the author's own. What this takes away: a refresh target computed in a template. Redirect from the server, or navigate
from code.
