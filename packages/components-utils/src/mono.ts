/**
 * **The one monospace stack every component writes** (code's look, otp-input's boxes), so code, a one-time code and anything
 * later set in a fixed width use the same face on a page. The system's own first (`ui-monospace`: SF Mono on Apple), then the
 * usual face of each system. A string the minifier folds into each sheet that uses it; not a custom property, so it is no
 * token in tokens.ts's contract, and a page sets its own on the element it styles.
 */
export const MONO = 'ui-monospace,Menlo,Consolas,"Courier New",monospace';
