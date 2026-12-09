---
'@verajs/motion': patch
---

One preset table: the presets module's. The object table `./internal` exported (`lookUpPreset`, `lookUpMerged`,
`PRESETS`, and the `Preset` and `PresetTable` types) is removed; `vera-motion-emit` wires `@verajs/motion/presets`,
and `motion-vocabulary.json` is generated from that module, unchanged.
