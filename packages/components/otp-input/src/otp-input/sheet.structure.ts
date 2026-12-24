/**
 * **<vera-otp-input> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the dots of a masked code, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraOtpInputStructure$';

/** Written on the host by the element, read here through inheritance: how many boxes, and which one is lit. */
export const LENGTH = '--_vera-otp-length';
export const LIT = '--_vera-otp-lit';
/** On the host while the user has a masked code shown. */
export const SHOWN = 'data-vera-otp-shown';

export const RULES =
  `:where([data-vera-otp-input-host][masked]:not([${SHOWN}])) :where(input){-webkit-text-security:disc}` +
  /** The placeholder is no code. */
  ':where([data-vera-otp-input-host][masked]) :where(input)::placeholder{-webkit-text-security:none}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-otp-input-host][hidden]:not([hidden="until-found"])){display:none}';
