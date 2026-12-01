/**
 * The per-element stagger offset, as a fraction of `play`: the stagger module writes it on each element, and the
 * transition driver's delay reads it. A deliberate twin of the full engine's `STAGGER_PROPERTY` (`registry.ts`):
 * importing it would bring that registry into the lean bundles (825 → 2,280 B gz, measured), and moving it out of the
 * registry would reorder the full engine's raced bytes. `tests/motion-host-twins.test.mjs` holds the two equal; the
 * twin goes when the full engine is retired.
 */
export const STAGGER_PROPERTY = '--vm-so';
