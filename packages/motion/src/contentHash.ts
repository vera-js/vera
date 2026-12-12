/**
 * FNV-1a, 64-bit, as fourteen base36 characters — the content hash that names a rule.
 *
 * **It exists for determinism across two processes, not for speed or dedup.** The server and the
 * client must independently arrive at the same name for the same generated text, or SSR markup
 * carries names the client never defines. A `Map` to a counter would dedup perfectly and break
 * exactly that, and so would anything stateful: activation order is UNKNOWABLE here, because a
 * client root is walked at custom-element upgrade and the autoloader makes that `await import()`
 * over the network. Two loads of one page can differ from each other. The name must therefore be a
 * pure function of its own body and of nothing else — see `tests/motion-order-independence.test.mjs`.
 *
 * **Why 64 and not 32.** The previous 32-bit form said "32 bits is enough on purpose: a collision's
 * cost is a wrong animation on one page, not corruption". The first half was optimistic and the
 * second was the thing worth fixing — a wrong animation IS the defect, `acquire` discards the
 * `cssText` it is handed on a hit, and a searched-for pair (`r7wzx` / `ra6cd`) demonstrated it in
 * Chromium. Measured rates for N distinct rules on a page:
 *
 * | bits | accident @10k rules | targeted second preimage |
 * | ---- | ------------------- | ------------------------ |
 * | 32   | 1 in 83             | ~13 minutes              |
 * | 64   | 1 in 370 billion    | ~10^5 years              |
 *
 * **Why base36 and not a denser alphabet, which is a measured reversal.** The first 64-bit form
 * packed six bits per character over `[A-Za-z0-9_-]`, reaching eleven characters on the reasoning
 * that a CSS identifier accepts all 64 symbols so hex was wasting half of each character. True, and
 * it cost **105 B gzipped** — the 64-character alphabet is a high-entropy literal gzip cannot
 * compress, and the packing loop is hand-rolled where `toString(36)` is free. Two 32-bit halves in
 * base36 are seven characters each, so the name is 14 rather than 11. Those three characters are
 * repeated per element and per selector, which is exactly the shape gzip erases; the 105 B were
 * paid once per bundle by every consumer. Measured both ways before choosing.
 *
 * A leading digit is therefore possible, which is fine in both positions the name appears: an
 * attribute VALUE (`[data-vm-motion="…"]`), and after the `vm-` prefix in a keyframes identifier.
 *
 * The FUNCTION matches omni's twin (`fnv1a64`), which the shared corpus in
 * `docs/motion-spec/fixtures/hash-vectors.json` pins; only the ENCODING differs (they hex), and the
 * engines never share generated rules, so the names were already distinct by ratified decision.
 */

/** The 64-bit accumulator in four 16-bit limbs. `Math.imul` cannot carry 64 bits, and BigInt
 *  measured 5.5x slower and ships heavier; the limb form is what omni's PHP twin uses too. */
const fnv1a64 = (text: string): [number, number, number, number] => {
  let a0 = 0x2325, a1 = 0x8422, a2 = 0x9ce4, a3 = 0xcbf2;
  for (let i = 0; i < text.length; i++) {
    /* eslint-disable no-bitwise -- FNV-1a IS bitwise; the rule guards `&`-for-`&&` typos, and a
       hash function is its legitimate exception. */
    a0 ^= text.charCodeAt(i) & 0xffff;
    /* eslint-enable no-bitwise */
    /** The prime 0x100000001b3 has two non-zero limbs: b0 = 0x1b3 and b2 = 0x100.
     *  The carry is `c >> 16`, exactly `Math.floor(c / 65536)` here: every limb is masked to at
     *  most 0xffff, so with the carries chained c0 ≤ 28 507 725, c1 ≤ 28 508 159, c2 ≤ 45 285 119
     *  and c3 ≤ 45 285 375, each a nonnegative integer far under 2³¹, where the shift and the
     *  floored division agree. */
    const c0 = a0 * 0x1b3;
    // eslint-disable-next-line no-bitwise -- the carry above
    const c1 = a1 * 0x1b3 + (c0 >> 16);
    // eslint-disable-next-line no-bitwise -- the carry above
    const c2 = a2 * 0x1b3 + a0 * 0x100 + (c1 >> 16);
    // eslint-disable-next-line no-bitwise -- the carry above
    const c3 = a3 * 0x1b3 + a1 * 0x100 + (c2 >> 16);
    /* eslint-disable no-bitwise */
    a0 = c0 & 0xffff; a1 = c1 & 0xffff; a2 = c2 & 0xffff; a3 = c3 & 0xffff;
    /* eslint-enable no-bitwise */
  }
  return [a0, a1, a2, a3];
};

export const contentHash = (text: string): string => {
  const [a0, a1, a2, a3] = fnv1a64(text);
  return (a1 * 65536 + a0).toString(36).padStart(7, '0') +
    (a3 * 65536 + a2).toString(36).padStart(7, '0');
};

/**
 * There is deliberately NO hex twin of the above. One existed briefly, to check this function
 * against the shared cross-engine corpus — and it was shipped in `vera-motion.min.js` and
 * `vera-motion-client.min.js` (both bundles since retired), verification-only code in every consumer's bundle. The corpus check
 * now DECODES a name back to its 64 bits (`tests/motion-registry-hash.test.mjs`), which costs
 * nothing here and tests strictly more: a hex twin shares the hash but bypasses the encoding, so a
 * mis-packed name would pass while every generated rule name was wrong.
 */
