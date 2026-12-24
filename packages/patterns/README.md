# Patterns

Pieces of a page, made of plain HTML and CSS and, where something is pressed or moves, of [Vera components](../components) with no look
of their own (`./structure`) and motion. **You copy a pattern's markup and its CSS, and both are yours.** The components stay packages: a
newer one mends how they work and leaves your copy as it is.

This folder is not a package. Nothing in it is published to npm.

| Pattern | Versions | Components |
| --- | --- | --- |
| Header: your name and your links, which fold where it is narrow; Escape and a press outside do not close them | [`header/1`](header/1) | none |
| Header with menus: links under a link, without a script; Escape and a press outside close them, a press on a link does not. It has ids, so once on a page | [`header-menu/1`](header-menu/1) | none |
| Hero: a headline, two links and a picture | [`hero/1`](hero/1) | none |
| Features in tabs, a picture in each | [`features/1`](features/1) | tabs, motion |
| Numbers: four of them, a word below each | [`numbers/1`](numbers/1) | none |
| Pricing: three plans, one that stands out | [`pricing/1`](pricing/1) | none |
| Questions: answers that open | [`questions/1`](questions/1) | none |
| Quotes: what customers say, three beside each other | [`quotes/1`](quotes/1) | none |
| Logos: who works with you, in a row | [`logos/1`](logos/1) | none |
| Team: a picture, a name and what they do | [`team/1`](team/1) | none |
| Gallery: pictures that open full screen, with a swipe and a zoom | [`gallery/1`](gallery/1) | lightbox |
| Branches: places in regions, of which one can be chosen | [`branches/1`](branches/1) | none |
| Entries: a card for each, with a picture, a title, a date and a few words; one card or none stands too | [`entries/1`](entries/1) | none |
| Entry: the page of one, with room for what an editor writes | [`entry/1`](entry/1) | none |
| Action: one sentence and one thing to press | [`action/1`](action/1) | none |
| Contact: a form of the browser's own fields; needs an address to send to | [`contact/1`](contact/1) | none |
| Not found: the page for an address that leads nowhere | [`not-found/1`](not-found/1) | none |
| Footer: links in groups and the small print | [`footer/2`](footer/2) | none |

To see one, build, run `node examples/components/serve.js`, and open `/packages/patterns/?features/1` on the address it prints.

## What a pattern is held to

- **A folder a version**: `<name>/<version>/pattern.html`, `pattern.css`, `images/`. **A version does not change once it is out, and stays
  here**; a mend is the next version. `versions.json` has the hash of each, which the tests compare.
- **It names itself**, `Vera pattern: features, version 1`: in a comment that its outer element begins with, so that it goes along with a copy of that, and on the first
  line of the CSS.
- **It can be put in a page twice**: no `id`, and one class, `vp-<name>`, with every rule beneath it. `header-menu/1` alone has ids, since a button names its popover by
  one, and stands once on a page: take the old one out before you put a copy in.
- **All of its CSS is in `@layer vera`**, so a rule of yours in no layer wins. A Tailwind 4 class wins once your CSS says, before the framework's
  import, `@layer theme, base, vera, components, utilities;`.
- **It stands before the script runs**: the CSS is keyed on what the markup says, and only a state the component writes (`aria-selected`) on what it writes.
- **The space at its sides is the page's**: a pattern has a width it does not go past and none of its own around it, so on a narrow screen it goes to the
  edge of what you put it in. Give that some padding.
- **Its colors are the page's** `--vera-*` properties, each with Vera's own default after it, light and dark.
- **What tells one of several apart is seen in forced colors too** (a high contrast theme drops fills and shadows): the chosen tab, the row in use.
- **Its pictures stand for yours**: small drawings in Vera's own accent, the same in light and in dark. Put in your own, for a dark page too.
- **A `display` on something that can be `hidden` says `:not([hidden])`.**
- **It names what is published**: every tag, attribute, slot, part and property is in the packages' own data.
- **It asks nothing of another site**, and holds no script.

`tests/pattern-rules.mjs` holds the files to this, and `tests/browser/patterns.test.js` runs each version in Chromium, Firefox and WebKit, in light and
dark, at 320 px, twice on a page and with no script. Forced colors are run in Chromium and Firefox alone: the tests have no way to turn them on in WebKit, so its row is
skipped, which says nothing about it.

A commit that touches this folder alone may take the shorter gate, `node scripts/patterns-gate.mjs`, in a checkout whose build a full gate passed. It says
so when a change may not.
