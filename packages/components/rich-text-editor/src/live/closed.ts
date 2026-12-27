/**
 * **The page's forms that no reader may ask.** A form gives its named fields in place of its own properties: with `<input name="nextSibling">` in it, whoever walks from the
 * form to the block after it walks into the form's own fields, and that block is left out with no word said. ProseMirror's parser walks so too. So where a field has a name
 * that is asked of a node, the block the form is in is held whole, as the page's own HTML, and nobody walks through it. A field called `name` or `title` closes nothing.
 */

/** What ProseMirror's parser asks a node for, held to its source by `tests/rich-text-editor-closed.test.mjs`, and then what our own readers do. */
export const ASKED: ReadonlySet<string> = new Set(
  (
    'appendChild childNodes compareDocumentPosition contains firstChild matches namespaceURI nextSibling nodeName nodeType nodeValue ownerDocument parentNode previousSibling querySelector style tagName webkitMatchesSelector ' +
    'append attributes cloneNode firstElementChild getAttribute getAttributeNames hasAttribute lastChild localName parentElement querySelectorAll removeAttribute replaceWith textContent'
  ).split(' '),
);

const parentOf = (node: Node): Node => Reflect.get(Node.prototype, 'parentNode', node) as Node;

/**
 * The nodes at the top of `body` that have such a form in them, each with the first such name. Every form of the text is taken for one where any field or picture has such a name: a
 * field can be of a form it does not stand in.
 */
export const closedIn = (body: Element): ReadonlyMap<Node, string> => {
  const closed = new Map<Node, string>();
  const forms = body.querySelectorAll('form');
  if (forms.length === 0) return closed;
  const name = [...body.querySelectorAll('[id]:not(form),[name]:not(form)')].flatMap((field) => [field.getAttribute('id') ?? '', field.getAttribute('name') ?? '']).find((each) => ASKED.has(each));
  if (name === undefined) return closed;
  for (const form of forms) {
    let at: Node = form;
    for (let up = parentOf(at); up !== body; up = parentOf(at)) at = up;
    closed.set(at, name);
  }
  return closed;
};
