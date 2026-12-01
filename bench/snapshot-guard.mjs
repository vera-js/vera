/**
 * **A snapshot is refused while any contender failed to measure.** `size.mjs` prints a failed contender as `FAILED`
 * and leaves it out of its tables, which is right for a reading on screen and wrong for `--snapshot`: the committed file
 * would lose that row in silence, and the docs generated from it would drop a competitor or a Vera entry with no red
 * anywhere. Without the bench's own install (`cd bench && npm install`), every competitor fails to resolve, and the
 * snapshot once lost all of them this way; only reading its diff caught it.
 *
 * Kept out of `size.mjs`, which measures as it loads, so a test can call it alone.
 *
 * @param {Record<string, Array<{ name: string, error?: string }>>} shapes each app shape's results, by shape name
 * @returns {string[]} one line per failed contender, `shape: name (error)`; empty when every contender measured
 */
export const failedContenders = (shapes) =>
  Object.entries(shapes).flatMap(([shape, rows]) => rows.filter((r) => r.error).map((r) => `${shape}: ${r.name} (${r.error})`));
