/** **What is drawn for one `<optgroup>`**: a group, and its heading. The rows are put in after the heading. */

/** Text only, never markup. The group takes its name from `aria-label`, so the heading is seen and not said a second time. */
export const groupNode = (doc: Document, mark: string, name: string): HTMLElement => {
  const node = doc.createElement('div');
  const heading = doc.createElement('span');
  node.setAttribute('role', 'group');
  node.setAttribute('aria-label', name);
  heading.setAttribute('aria-hidden', 'true');
  heading.textContent = name;
  for (const [each, part] of [[node, 'group'], [heading, 'group-label']] as const) {
    each.setAttribute('data-vera-part', part);
    each.setAttribute(mark, part);
  }
  node.append(heading);
  return node;
};
