/**
 * Puts an anchor name of ours on the author's node or takes it off. The page's own names stay, those a style sheet gives too, which an
 * inline one would hide; once ours was there, those are inline and stay as they were read.
 */
export const markAnchor = (node: HTMLElement, name: string, on: boolean): void => {
  const { style } = node;
  const own = style.getPropertyValue('anchor-name') || (on ? (node.ownerDocument.defaultView?.getComputedStyle(node).getPropertyValue('anchor-name') ?? '') : '');
  const names = own.split(/\s*,\s*/).filter((each) => each !== '' && each !== 'none' && each !== name);
  if (on) names.push(name);
  if (names.length === 0) style.removeProperty('anchor-name');
  else style.setProperty('anchor-name', names.join(', '));
};
