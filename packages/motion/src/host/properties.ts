/**
 * The per-element stagger offset, as a fraction of `play`: the stagger module writes it on each element, and the
 * intersection driver's delay reads it. A deliberate twin of the full engine's `STAGGER_PROPERTY` (`registry.ts`):
 * importing it would bring that registry into the lean bundles (825 → 2,280 B gz, measured), and moving it out of the
 * registry would reorder the full engine's raced bytes. `tests/motion-host-twins.test.mjs` holds the two equal; the
 * twin goes when the full engine is retired.
 */
export const STAGGER_PROPERTY = '--vm-so';
/** The mirrored offset, as a fraction of `play`: the members after this one, so the last in leaves first. The twin of
 *  the full engine's `STAGGER_BACK_PROPERTY`, held equal by the same test. */
export const STAGGER_BACK_PROPERTY = '--vm-sb';
/** A stagger group's last offset, as a fraction of `play`, written once on the parent: a child's offset back is this
 *  minus its own offset, worked out when it leaves (`intersection`), so starting a group writes nothing per child. */
export const STAGGER_SPAN_PROPERTY = '--vm-sn';
