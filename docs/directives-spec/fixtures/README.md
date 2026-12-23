# Shared directive fixtures

Read by more than one engine: each runs the same rows, so a rule cannot mean one thing here and another there. A row
changes only with every reader's agreement, and the file is kept byte for byte.

| Fixture | What it states | Run by |
| --- | --- | --- |
| `polling-rhythm.json` | when a poll asks again: the waits as written, what news, silence, input and coming back make of them, and whole sequences with the time the next call is due | `tests/directives-poll.test.mjs`: the tables through `poll-rhythm.ts`, the sequences through `@verajs/directives/poll` |
