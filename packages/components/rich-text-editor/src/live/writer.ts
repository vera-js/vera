/**
 * **The document written as HTML**, in a document that no window shows: there a detached picture loads nothing and a plugin's custom element is not made at each
 * letter. What the page wrote and the schema does not name (`own`) is written back here, all of it; the editor shows a few of those attributes.
 *
 * It is not the engine's serializer, which nests marks by their rank in the schema: `<strong id="s">some <span>in</span> more</strong>` came back as three `strong`
 * of one id wherever the span's rank was the lower. In the page's HTML an element is inside another or beside it, so of the marks that begin at one place the
 * one that goes on longest is the outer one; of two that end together, the one the page had outside (`nth`), and the rank only between two the page did not write.
 */
import { DOMSerializer, Fragment } from 'prosemirror-model';
import type { DOMOutputSpec, Mark, Node as ProseNode } from 'prosemirror-model';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { WORDS, isBetween, isKeepable, joined, keepsOf, ownOf, refusedIn } from './own.js';
import type { Pair } from './own.js';

/** Writes the document back as HTML. */
export type Writer = {
  /** One block, as HTML; its tags too where it is words the page had none around. */
  html: (node: ProseNode) => string;
  /** All of it, in an element of the document no window shows. */
  tree: (content: Fragment) => HTMLElement;
};

/** The engine's own, its last argument too, which its types leave out: a drawing that is an array out of the attributes is refused there. */
const render = DOMSerializer.renderSpec as (doc: Document, drawing: DOMOutputSpec, namespace: null, attributes: Readonly<Record<string, unknown>>) => { dom: HTMLElement; contentDOM?: HTMLElement };

/** Development is told of what the last lock keeps out. */
const leaveOut = (what: string, name: string): void => {
  warnOnce('rich-text-editor', '<vera-rich-text-editor>', 'rich-text-editor-bad-value', __DEV__ && PROSE['rich-text-editor-bad-value'](`${what} is left out of the text`), name);
};

/**
 * The HTML in an element, so that it reads back as it is: the parser drops one new line right after `<pre>`, and the platform writes none in its place, so a text
 * that begins with one lost it at each opening. The element is changed.
 */
export const htmlOf = (holder: Element): string => {
  for (const element of holder.querySelectorAll('pre, listing, textarea')) if (/^\n/.test((element.firstChild as Text | null)?.data ?? '')) element.prepend('\n');
  return holder.innerHTML;
};

const nthOf = (mark: Mark): number => ownOf(mark.attrs)?.nth ?? 0;
/** Words the page had no tag around, on a paragraph that has nothing else of its own. */
const isLoose = (node: ProseNode): boolean => {
  const own = ownOf(node.attrs);
  return own?.bare === true && own.attributes.length === 0 && node.type.name === 'paragraph' && node.content.size > 0;
};
export const writerOf = ({ nodes, marks }: Pick<DOMSerializer, 'nodes' | 'marks'>, doc: Document): Writer => {
  const spare = doc.implementation.createHTMLDocument('');
  /**
   * One attribute of each name, as the parser made it: `setAttribute` throws for a name like `@click`, which the parser reads, and a copy of a parsed one can be
   * set on any element. One stays for each name the texts had, as long as the editor does.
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
        if (__DEV__) leaveOut(`the attribute ${name} on <${element.localName}>`, name);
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

  /** The page's own HTML, as nodes. The last lock on it too, whatever made the document. */
  const sourceOf = (html: string): Node => {
    const holder = spare.createElement('template');
    holder.innerHTML = html;
    const refused = refusedIn(holder.content, () => false, false);
    if (refused.length === 0) return holder.content;
    if (__DEV__) leaveOut(`the HTML held with ${refused.join(', ')}`, refused.join());
    return spare.createDocumentFragment();
  };
  const stand = (text: string | undefined, into: Node): void => {
    if (text !== undefined && isBetween(text)) into.appendChild(sourceOf(text));
  };

  const nodeOf = (node: ProseNode): Node => {
    if (node.isText) return spare.createTextNode(node.text!);
    if (keepsOf(node.type.spec).source === true) return sourceOf(node.attrs.html as string);
    const { dom, contentDOM } = elementOf(nodes[node.type.name](node), node);
    if (contentDOM === undefined) return dom;
    const { content, firstChild } = node;
    const own = ownOf(node.attrs);
    /**
     * The page wrote the words with no `<p>` around them: so they are written, while the paragraph has nothing of its own and no other follows it, where the two
     * would no longer look alike.
     */
    const bare = own?.bare === true && firstChild?.type.name === 'paragraph' && (ownOf(firstChild.attrs)?.attributes.length ?? 0) === 0 && content.maybeChild(1)?.type !== firstChild.type;
    if (bare) {
      stand(ownOf(firstChild.attrs)?.before, contentDOM);
      write(firstChild.content, 0, firstChild.childCount, [], contentDOM);
    }
    write(content, bare ? 1 : 0, content.childCount, [], contentDOM);
    stand(own?.after, contentDOM);
    if (own?.lacks === undefined) return dom;
    /** Elements of the drawing that the page had not: gone again, but for one that has words beside another element, a caption since written. */
    const whole = spare.createDocumentFragment();
    whole.append(dom);
    for (const tag of [...(keepsOf(node.type.spec).inner ?? []), (dom as Element).localName]) {
      const element = own.lacks.includes(tag) ? whole.querySelector(tag) : null;
      if (element !== null && element.childNodes.length <= (element.parentNode!.childNodes.length > 1 ? 0 : 1)) element.replaceWith(...element.childNodes);
    }
    return whole;
  };

  /** The children `from` to `to` into `into`, whose elements outside it stand for the marks in `open`. */
  const write = (content: Fragment, from: number, to: number, open: readonly Mark[], into: Node): void => {
    for (let at = from; at < to; ) {
      const node = content.child(at);
      if (node.isBlock) {
        stand(ownOf(node.attrs)?.before, into);
        /** Two of them side by side would be one. */
        if (isLoose(node) && (at === 0 || !isLoose(content.child(at - 1)))) {
          write(node.content, 0, node.childCount, [], into);
          at++;
          continue;
        }
      }
      let outer: Mark | null = null;
      let end = at;
      for (const mark of node.marks) {
        if (marks[mark.type.name] === undefined || mark.isInSet(open)) continue;
        let stop = at + 1;
        if (mark.type.spec.spanning !== false) while (stop < to && mark.isInSet(content.child(stop).marks)) stop++;
        if (stop > end || (stop === end && nthOf(mark) < nthOf(outer!))) {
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

  return {
    html: (node) => {
      const holder = spare.createElement('div');
      holder.append(nodeOf(node));
      return htmlOf(holder);
    },
    tree: (content) => {
      const all = spare.createElement('div');
      write(content, 0, content.childCount, [], all);
      return all;
    },
  };
};
