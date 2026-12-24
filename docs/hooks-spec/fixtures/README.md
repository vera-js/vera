# Shared conformance fixtures: hooks

Contracts that more than one engine on a page must keep. Each file is plain JSON, hand-derived from its rule, so any
engine can run it.

| contract | file | run by |
| --- | --- | --- |
| the live-region record on the document (`Symbol.for('vera.announce')`): its fields and their types, how an older and a newer record are treated, and what two announcers on one page say between them | `announce-record.json` | vera: `tests/hook-announce-record.test.mjs`, with two copies of `@verajs/hooks/announce` |
| typing letters to reach an item of a list: which characters join, where a search begins, what a repeated letter does, a disabled item, and when a space is a character | `typeahead.json` | vera: `tests/hook-typeahead-fixture.test.mjs` |

An engine with its own announcer runs every case twice, with itself as `a` and then as `b`, the other side being a copy
of `@verajs/hooks/announce`. An announcer with no `want` (a label said only if it is still wanted after a settle window)
runs the cases whose steps have none.

Not in the file, because they need a real browser: a message is written inside the topmost open modal, since a modal
makes everything outside it inert (vera: `tests/browser/announce.test.js`).
