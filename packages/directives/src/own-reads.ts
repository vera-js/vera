/**
 * **The platform's own reads, called on a node and never asked of it.** A form gives its named fields in place of its own properties and
 * methods, and a document its named forms and images: with a field named `children`, `form.children` is the field. An ordinary form
 * stopped the walk so, and the fields of a marked part inside a page's form could stand in for the form's own children.
 *
 * Each bundle takes the few it calls. On a server the node is asked: its forms give no field in place of a property, and its classes
 * share no prototype to ask (its `Element` answers 1 for a shadow root's `nodeType`).
 */
export type Own<T> = (this: Node, given?: string) => T;
type Read = (this: Node, given?: string) => unknown;
type Proto = Record<string, Read | undefined> & { __lookupGetter__(name: string): Read | undefined };

const onServer = (globalThis as { _$ssr$?: boolean })._$ssr$ === true;

/** The getter first, through the prototype's own chain: a property read on a prototype throws. */
const from = (proto: Proto | undefined, names: string): Read[] =>
  names.split(' ').map((name) => (!onServer && (proto?.__lookupGetter__(name) ?? proto?.[name])) || function (given) {
    const read = (this as unknown as Record<string, unknown>)[name];
    return typeof read === 'function' ? (read as Read).call(this, given) : read;
  });

/** Of an element, by name, those of `Node` among them. */
export const own = (names: string): unknown[] => from((globalThis as { Element?: { prototype: unknown } }).Element?.prototype as Proto | undefined, names);

/** Of a document, by its own chain: a test's page may have no `Document` at hand. */
export const ownOfDocument = (names: string): unknown[] => from(typeof document === 'undefined' ? undefined : Object.getPrototypeOf(document), names);
