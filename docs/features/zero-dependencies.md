# Zero dependencies

## The claim

**Every package this repository publishes has zero third-party runtime dependencies — the whole stack,
not just the core — but for three editor components, each named below with what it needs. Everywhere else:
nothing to audit, nothing to patch, no transitive CVE surface.**

## The evidence

Transitive `dependencies` for the packages a consumer installs to render the same working counter
measured in [size.md](size.md):

<!--size:table.deps-->
| Framework | third-party deps | what they are |
| --- | ---: | --- |
| Van.js | 0 | — |
| Preact + signals | 0 | — |
| petite-vue | 0 | — |
| **VeraJS + own renderer** | **0** | — |
| **VeraJS + lit-html** | **1** | `@types/trusted-types` |
| React | 1 | `scheduler` |
| Alpine.js | 2 | `@vue/reactivity`, `@vue/shared` |
| Solid | 3 | `csstype`, `seroval`, `seroval-plugins` |
| Lit | 5 | `@lit-labs/ssr-dom-shim`, `@lit/reactive-element`, `@types/trusted-types`, `lit-element`, +1 more |
| Vue | 22 | `@babel/helper-string-parser`, `@babel/helper-validator-identifier`, `@babel/parser`, `@babel/types`, +18 more |
<!--/size:table.deps-->

**All sixteen `@verajs/` packages** declare no third-party dependency: `core`, `lite`, `static`, `renderer`, `router`,
`autoloader`, `inserts`, `jsx`, `ssr`, `store`, `styles`, `directives`, `motion`, `hooks`, `eslint-config` and `tsconfig`. What they
name is first-party: core depends on `@verajs/inserts` (its production bundle inlines it); `renderer`, `store`, `ssr`,
`directives` and `hooks` have `@verajs/core` as a peer, `ssr` also `@verajs/styles`, and `motion` has `@verajs/directives`.
`lite` and `static` declare none at all.

**Of the 85 `@vera-components/` packages, 82 declare none either.** A component names `@verajs/hooks` where it uses a hook,
`@verajs/core` as a peer where it is a custom element, and another component where it is built from one (the date picker
from the calendar).

**Three wrap an editor written elsewhere**, and name it as a peer, so the page installs it and chooses its version:
`@vera-components/code-editor` and `@vera-components/markdown-editor` need [CodeMirror](https://codemirror.net) 6 and its Lezer
parser packages, and `@vera-components/rich-text-editor` needs [ProseMirror](https://prosemirror.net). A page that does not use
one of the three installs none of it.

Verify by enumerating rather than by list, since a list is what went stale here: this said "seven"
from before `store` and `styles` were split out of core in 0.2.0, and the command below named
the same seven, so running it confirmed the claim about a subset while reading as though it covered
everything.

```bash
node -e "const { globSync, readFileSync } = require('fs');
const published = globSync(['packages/*/package.json', 'packages/*/*/package.json'])
  .map((f) => JSON.parse(readFileSync(f, 'utf8'))).filter((m) => !m.private);
const ours = new Set(published.map((m) => m.name));
for (const m of published) {
  const names = (v) => (Array.isArray(v) ? v : Object.keys(v ?? {}));
  const third = [...names(m.dependencies), ...names(m.peerDependencies),
    ...names(m.optionalDependencies), ...names(m.bundledDependencies), ...names(m.bundleDependencies)]
    .filter((d) => !ours.has(d));
  console.log(m.name, third.length ? third : 'zero third-party');
}"
```

`tests/zero-dependencies.test.mjs` asserts the same thing on every run.

## Why measured this way

**Every field npm installs from.** `devDependencies` never reach a consumer, and counting them would
flatter every framework equally while describing nothing anyone installs — so they are the one
exclusion. `peerDependencies` are counted, since a consumer must install them. So are
`optionalDependencies`, which npm installs by default and merely tolerates failing. So are
`bundledDependencies` — those are packed **inside the tarball**, so a consumer receives them without
resolving anything, which would make the claim false in the most direct way available.

The command above and `tests/zero-dependencies.test.mjs` read the same five fields. They checked two
until 2026-08-30: the other three were a one-line manifest edit away from shipping a dependency while
both reported zero.

The count is transitive: a single direct dependency that drags in twenty is twenty packages in the
lockfile, twenty entries in an audit, and twenty chances for a supply-chain advisory.

## The honest framing

**Zero is not unique, and claiming it is would not survive a reader who checks.** Van.js,
petite-vue and Preact + signals all ship zero as well; React ships one. Say "zero" as a property,
never as a distinction.

**What is uncommon is holding zero across a complete stack.** The other zero-dependency options are
single-purpose micro-libraries — they have nothing to depend on because they do one thing. VeraJS
holds zero while also shipping a router, an SSR renderer and a JSX compiler. Lit, the framework
VeraJS actually competes with in design systems, ships five.

**Do not imply an audit story you have not earned.** "No dependencies" reduces supply-chain surface;
it says nothing about the security of the code that is there. One maintainer and no external audit
is the honest state — see [README.md](README.md) on what not to claim.

## Reproduce

```bash
cd bench && npm install && cd ..     # the competing frameworks, installed on demand
npm run build && node bench/size.mjs --snapshot
node scripts/sync-size-claims.mjs    # regenerates the table above
```
