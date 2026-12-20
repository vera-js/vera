/**
 * **The CSS number reader and the one rounding**, in a module of their own so a bundle that needs only the scroll range
 * grammar (`./scroll-css`) carries them without the setting table in `schema.ts`, which re-exports them unchanged.
 */
/**
 * **THE CSS `<number>` SHAPE, because `Number()` is not it.**
 *
 * JS accepts spellings CSS has never had, and a grammar that compiles to CSS must not: measured,
 * `scroll: '0x1'` parsed as 1, `'0b1'` as 1, `'0o2'` as 2 and `'0x1%'` as 0.01, and the same values
 * reached `inertia` and `play` through the shared number reader. The PHP twin would have to
 * reproduce JS's numeric quirks to stay byte-identical, which is the wrong direction for a parity
 * contract — the platform decides this, not the language the first engine happened to be written in.
 *
 * The shape is CSS's: optional sign, digits with an optional fraction OR a leading-dot fraction,
 * optional exponent. `'1e-1'` and `'+.5'` stay legal because CSS has them.
 *
 * **`'1.'` becomes illegal**, and that is deliberate rather than incidental: a trailing dot with no
 * fraction is not a CSS number, and the old `\d+\.?\d*` accepted it. Measured as the only spelling
 * this refuses that `Number()` would have taken and CSS would not.
 */
export const CSS_NUMBER = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/** The value of an authored number, or `null` unless it is spelled the way CSS spells one. */
export const cssNumber = (raw: string): number | null =>
  CSS_NUMBER.test(raw) ? Number(raw) : null;

/**
 * Rounds to a sane precision before it reaches the DOM. Sub-pixel noise past three decimals cannot
 * be rendered, and shorter strings mean less parsing.
 *
 * **Exported for generation and for parsing, and there must never be a second one:** the SAME
 * rounding has to name identical animations identically, or the content hash splits on formatting
 * noise two writers never intended to differ on. It lives HERE rather than in `apply.ts` because
 * `apply` and `generate` both import this module, so this is the only home that creates no cycle.
 *
 * **`-0` cannot escape**, and that matters across the PHP twin: `Math.round(-0.4)` is `-0`, but
 * `String(-0)` is `'0'` in JS while PHP casts `-0.0` to the string `'-0'`. Pinning formatted STRINGS
 * in the shared corpus is what keeps the two honest — the number form is exactly where `-0` hides,
 * since it serializes as `0` yet `Object.is(-0, 0)` is false.
 */
export const format = (value: number): string => String(Math.round(value * 1000) / 1000);
