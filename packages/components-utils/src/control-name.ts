/**
 * **The accessible name a form control takes from its labels, computed.** A reading of the accname
 * steps for an `<input>`, a `<textarea>` or a `<progress>`: `aria-labelledby` (each id's text), then `aria-label`, then its `<label>`s (a wrapping one and
 * every `<label for>`, through the control's own `labels`), then `title`. A label's text skips `hidden` and
 * `aria-hidden="true"` subtrees and the control itself, and takes an element's `aria-label`, an image's `alt` and an
 * SVG's `<title>` in place of its children. Most callers are development checks; error-summary ships it, to say which field
 * a browser's sentence is about, and date-picker, which names its button by it. It is a check that tells "no name" from a name, not the engine's
 * computation: a component's browser rows compare it with the engine's accessibility tree on their corpus.
 */

/** Whitespace runs as one space, trimmed: the text a name is compared as. */
export const flatText = (text: string): string => text.replace(/\s+/g, ' ').trim();

const skipped = (el: Element): boolean => el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true';

/** An SVG's own `<title>` child, read by walking its children: a selector is not needed for one level. */
const titleOf = (svg: Element): string => {
  for (const child of svg.children) if (child.localName === 'title') return child.textContent ?? '';
  return '';
};

/** The name content gives (accname's "name from content"), for one subtree, leaving out the nodes in `leave`. */
const fromContent = (node: Node, leave: readonly Element[]): string => {
  let out = '';
  for (const child of node.childNodes) {
    if (child.nodeType === 3) out += child.textContent ?? '';
    else if (child.nodeType === 1) {
      const el = child as Element;
      if (leave.includes(el) || skipped(el)) continue;
      const label = el.getAttribute('aria-label');
      if (label !== null && flatText(label) !== '') out += ` ${label} `;
      else if (el.localName === 'img') out += ` ${el.getAttribute('alt') ?? ''} `;
      else if (el.localName === 'svg') out += ` ${titleOf(el)} `;
      else out += ` ${fromContent(el, leave)} `;
    }
  }
  return out;
};

/**
 * The control's accessible name from its labels, flattened; `''` when it has none. `without` is what else in a label is
 * not to be read: a button we put there is named after this name, and would otherwise be in it.
 */
/**
 * The name an element gives itself, flattened: `aria-labelledby` (each id's text), else `aria-label`; `''` when it has
 * neither. The first two steps of every element's name; what follows them depends on its role.
 */
export const ownLabel = (element: Element, leave: readonly Element[] = [element]): string => {
  const ids = element.getAttribute('aria-labelledby');
  if (ids !== null) {
    const root = element.getRootNode() as Document | ShadowRoot;
    let name = '';
    for (const id of ids.split(/\s+/)) {
      const target = id === '' ? null : root.getElementById(id);
      if (target !== null) name += ` ${fromContent(target, leave)} `;
    }
    if (flatText(name) !== '') return flatText(name);
  }
  return flatText(element.getAttribute('aria-label') ?? '');
};

/** The name a node's content gives, flattened, leaving out `leave` (a control inside a label is not the label's text). */
export const contentName = (node: Node, leave: readonly Element[] = []): string => flatText(fromContent(node, leave));

export const labelName = (control: HTMLInputElement | HTMLTextAreaElement | HTMLProgressElement, without: readonly Element[] = []): string => {
  const leave = [control, ...without];
  const label = ownLabel(control, leave);
  if (label !== '') return label;
  let fromLabels = '';
  for (const each of control.labels ?? []) fromLabels += ` ${fromContent(each, leave)} `;
  const labeled = flatText(fromLabels);
  return labeled !== '' ? labeled : flatText(control.getAttribute('title') ?? '');
};
