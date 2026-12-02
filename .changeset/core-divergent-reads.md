---
'@verajs/core': patch
---

A hook whose re-run reads differ from its last run's could keep a broken link: a later write then missed it without any error, woke a hook that no longer read the key, or reported a TypeError from inside the engine. Every read is now linked at the key's current count.
