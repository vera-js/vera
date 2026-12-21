/**
 * **Values the lean scrub path reads, by name, in the shape of a spec case** (`docs/motion-spec/fixtures/`): `raw` is
 * the `data-vd-motion` text, `packs` the vocabulary modules the page wires beside `[motion, scroll]`, and `rejected`
 * the development codes the host says for it (empty: accepted, and the element is named). Plain ESM with no Node
 * import, so a browser page imports it as a node test does: `tests/motion-scroll-lean.test.mjs` reads every case on the
 * lean path, and the browser parity file imports it too. Production says no code, so a reader there reads only whether
 * the element is named.
 */
export const LEAN_GRAMMAR = [
  { name: 'range-one-half', raw: `{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', scroll: '70%' }`, packs: [], rejected: [] },
  { name: 'range-one-alignment-with-a-space', raw: `{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', scroll: '70% 50%' }`, packs: [], rejected: [] },
  { name: 'range-three-halves', raw: `{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', scroll: '10%, 20%, 30%' }`, packs: [], rejected: [{ code: 'motion-setting-range' }] },
  { name: 'bare-pair', raw: `{ keyframes: { rotate: '0deg, 360deg' }, play: 'scroll' }`, packs: [], rejected: [] },
  { name: 'bare-four-spread', raw: `{ keyframes: { opacity: '0, 1, 0, 1' }, play: 'scroll' }`, packs: [], rejected: [] },
  { name: 'position-past-100', raw: `{ keyframes: { opacity: '0% 0, 120% 1' }, play: 'scroll' }`, packs: [], rejected: [{ code: 'motion-bad-position' }] },
  { name: 'position-written-twice', raw: `{ keyframes: { translate-y: '50% 10px, 50% 40px, 100% 0px' }, play: 'scroll' }`, packs: [], rejected: [{ code: 'motion-duplicate-position' }] },
  { name: 'positioned-beside-bare', raw: `{ keyframes: { opacity: '50% .5, 1, 0' }, play: 'scroll' }`, packs: [], rejected: [{ code: 'motion-parse-failed' }] },
  { name: 'ease-bare-keyword', raw: `{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', ease: ease-in-out }`, packs: [], rejected: [] },
  { name: 'paint-text-keyframes', raw: `{ keyframes: { background: '0% red, 100% blue' }, play: 'scroll' }`, packs: ['paint'], rejected: [] },
  { name: 'shadow-three-stops', raw: `{ keyframes: { shadow: '0 0 0 #000, 0 4px 8px #000, 0 8px 16px #000' }, play: 'scroll' }`, packs: ['paint'], rejected: [{ code: 'motion-needs-kinetics' }] },
  { name: 'shadow-lone', raw: `{ keyframes: { shadow: '0 2px 8px #0003' }, play: 'scroll' }`, packs: ['paint'], rejected: [{ code: 'motion-needs-kinetics' }] },
  { name: 'path-key', raw: `{ keyframes: { path: '0% 0, 100% 100' }, play: 'scroll' }`, packs: ['path'], rejected: [{ code: 'motion-needs-kinetics' }] },
  { name: 'bands', raw: `{ keyframes: { translate-y: '0% 0px, 100% 40px; [phone]: 100% 10px' }, play: 'scroll' }`, packs: [], rejected: [{ code: 'motion-needs-kinetics' }] },
  { name: 'per-property-ease', raw: `{ keyframes: { opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' } }, play: 'scroll', ease: 'ease-out' }`, packs: [], rejected: [{ code: 'motion-needs-kinetics' }] },
  { name: 'lone-value', raw: `{ keyframes: { color: 'rgb(255 0 0)' }, play: 'scroll' }`, packs: ['paint'], rejected: [{ code: 'motion-parse-failed' }] },
];
