/** A component's host: the mark says that it was set up before, so what it holds is the render's. `_$`, so no build mangles it. */
interface Drawn extends Element { _$veraDrawn$?: boolean }

/**
 * **Whether a component that renders `part` beside the author's nodes may render it at once.** Hydration takes what a host holds for the
 * server's markup and clears it where it differs, the author's nodes with it. So where this answers false the first render is `null`, which
 * hydration leaves alone, and the part comes in a layout effect, before paint. The server's own part beside the author's nodes is taken out
 * here, or there would be two; with `keep` it stays, for a component that goes on with it. For a client only: a server renders at once.
 */
export const beginsAlone = (host: Element, part: string, keep = false): boolean => {
  const drawn = (host as Drawn)._$veraDrawn$;
  (host as Drawn)._$veraDrawn$ = true;
  if (drawn || host.firstChild === null) return true;
  const served = host.querySelector(`:scope > [data-vera-part="${part}"]`);
  let theirs = served === null;
  for (const node of host.childNodes)
    if (node.nodeType === 1 ? node !== served && !(node as Element).hasAttribute('data-vm-sheet') : node.nodeType === 3 && node.nodeValue?.trim() !== '') theirs = true;
  if (theirs && !keep) served?.remove();
  return !theirs;
};
