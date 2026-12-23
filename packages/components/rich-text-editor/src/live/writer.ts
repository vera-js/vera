/**
 * **The document written as HTML**, in a document that no window shows: there a detached picture loads nothing and a plugin's custom element is not made at each
 * letter. What the page wrote and the schema does not name (`own`) is written back here, all of it; the editor shows a few of those attributes.
 *
 * It is not the engine's serializer, which nests marks by their rank in the schema: `<strong id="s">some <span>in</span> more</strong>` came back as three `strong`
 * of one id wherever the span's rank was the lower. In the page's HTML an element is inside another or beside it, so of the marks that begin at one place the
 * one that goes on longest is the outer one, and the rank decides only between two that end together.
 */
import { DOMSerializer, Fragment } from 'prosemirror-model';
import type { DOMOutputSpec, Mark, Node as ProseNode } from 'prosemirror-model';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { WORDS, isKeepable, joined, keepsOf } from './own.js';
import type { Own, Pair } from './own.js';

export type Writer = {
  /** One block, as HTML. */
  html: (node: ProseNode) => string;
  /** All of it, in an element of the document no window shows. */
  tree: (content: Fragment) => HTMLElement;
};

/** The engine's own, its last argument too, which its types leave out: a drawing that is an array out of the attributes is refused there. */
const render = DOMSerializer.renderSpec as (doc: Document, drawing: DOMOutputSpec, namespace: null, attributes: Readonly<Record<string, unknown>>) => { dom: HTMLElement; contentDOM?: HTMLElement };

const ownOf = (attributes: Readonly<Record<string, unknown>>): Own | null => (attributes.own as Own | null | undefined) ?? null;

export const writerOf = ({ nodes, marks }: Pick<DOMSerializer, 'nodes' | 'marks'>, doc: Document): Writer => {
  const spare = doc.implementation.createHTMLDocument('');
  /**
   * One attribute of each name, as the parser made it: `setAttribute` throws for a name like `@click`, which the parser reads, and a copy of a parsed one can be
   * set on any element.
   */
  const parsed = new Map<string, Attr>();
  const attributeOf = (name: string, value: string): Attr => {
    let one = parsed.get(name);
    if (one === undefined) {
      const holder = spare.createElement('div');
      /** Only a name that `isKeepable` let through: nothing in it ends it. */
      holder.innerHTML = `<i ${name}=""></i>`;
      parsed.set(name, (one = holder.firstElementChild!.attributes[0]));
    }
    const copy = one.cloneNode() as Attr;
    copy.value = value;
    return copy;
  };

  /** The page's attributes on `element`, beside those its drawing gave it. The last lock: one that may not be kept is left out, whatever made the document. */
  const put = (element: Element, attributes: readonly Pair[]): void => {
    for (const [name, value] of attributes) {
      if (!isKeepable(element.localName, name, value)) {
        if (__DEV__) warnOnce('rich-text-editor', '<vera-rich-text-editor>', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value'](`the attribute ${name} on <${element.localName}> is left out of the text`), name);
        continue;
      }
      const drawn = element.getAttribute(name);
      if (drawn === null) element.setAttributeNode(attributeOf(name, value));
      else if (WORDS.includes(name)) element.setAttribute(name, joined(drawn, value));
    }
  };

  /** A node's or a mark's element, with what is the page's own on it, and where its content goes. */
  const elementOf = (drawing: DOMOutputSpec, { type, attrs: attributes }: ProseNode | Mark): { dom: Node; contentDOM?: HTMLElement } => {
    const own = ownOf(attributes);
    if (own === null || !Array.isArray(drawing)) return render(spare, drawing, null, attributes);
    const { tags = [], inner = [] } = keepsOf(type.spec);
    /** The tags of the node's or the mark's own spec and no other: the lock on an attribute, for a tag. */
    const made = render(spare, own.tag === undefined || !tags.includes(own.tag) ? drawing : ([own.tag, ...(drawing as unknown[]).slice(1)] as unknown as DOMOutputSpec), null, attributes);
    put(made.dom, own.attributes);
    /** Before its content is in it, so an element of that name in the content is not taken for the drawing's. */
    if (own.inner !== undefined)
      for (const tag of inner) {
        const found = Object.hasOwn(own.inner, tag) ? made.dom.querySelector(tag) : null;
        if (found !== null) put(found, own.inner[tag]);
      }
    return made;
  };

  const nodeOf = (node: ProseNode): Node => {
    if (node.isText) return spare.createTextNode(node.text!);
    const { dom, contentDOM } = elementOf(nodes[node.type.name](node), node);
    if (contentDOM === undefined) return dom;
    const { content, firstChild } = node;
    /**
     * The page wrote the words with no `<p>` around them: so they are written, while the paragraph has nothing of its own and no other follows it, where the two
     * would no longer look alike.
     */
    if (ownOf(node.attrs)?.bare === true && firstChild?.type.name === 'paragraph' && ownOf(firstChild.attrs) === null && content.maybeChild(1)?.type !== firstChild.type) {
      write(firstChild.content, 0, firstChild.childCount, [], contentDOM);
      write(content, 1, content.childCount, [], contentDOM);
    } else write(content, 0, content.childCount, [], contentDOM);
    return dom;
  };

  /** The children `from` to `to` into `into`, whose elements outside it stand for the marks in `open`. */
  const write = (content: Fragment, from: number, to: number, open: readonly Mark[], into: Node): void => {
    for (let at = from; at < to; ) {
      const node = content.child(at);
      let outer: Mark | null = null;
      let end = at;
      for (const mark of node.marks) {
        if (marks[mark.type.name] === undefined || mark.isInSet(open)) continue;
        let stop = at + 1;
        if (mark.type.spec.spanning !== false) while (stop < to && mark.isInSet(content.child(stop).marks)) stop++;
        if (stop > end) {
          outer = mark;
          end = stop;
        }
      }
      if (outer === null) {
        into.appendChild(nodeOf(node));
        at++;
        continue;
      }
      const { dom, contentDOM } = elementOf(marks[outer.type.name](outer, node.isInline), outer);
      into.appendChild(dom);
      write(content, at, end, [...open, outer], contentDOM ?? dom);
      at = end;
    }
  };

  const box = spare.createElement('div');
  return {
    html: (node) => {
      box.replaceChildren();
      write(Fragment.from(node), 0, 1, [], box);
      return box.innerHTML;
    },
    tree: (content) => {
      const all = spare.createElement('div');
      write(content, 0, content.childCount, [], all);
      return all;
    },
  };
};
