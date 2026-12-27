/**
 * **The platform's own reads, called on a node and never asked of it.** A form gives its named fields in place of its own properties and
 * methods, and a document its named forms and images: with a field named `children`, `form.children` is the field. An ordinary form
 * stopped the walk so, and the fields of a marked part inside a page's form could stand in for the form's own children.
 *
 * Each bundle takes the few it calls. Undefined without a DOM, where nothing is walked.
 */
export type Own<T> = (this: Node, given?: string) => T;
type Proto = Record<string, unknown> & { __lookupGetter__(name: string): unknown };

/** The getter first, through the prototype's own chain: a property read on a prototype throws. */
const from = (proto: Proto | undefined, names: string): unknown[] => names.split(' ').map((name) => proto?.__lookupGetter__(name) ?? proto?.[name]);

/** Of an element, by name, those of `Node` among them. */
export const own = (names: string): unknown[] => from((globalThis as { Element?: { prototype: unknown } }).Element?.prototype as Proto | undefined, names);

/** Of a document, by its own chain: a test's page may have no `Document` at hand. */
export const ownOfDocument = (names: string): unknown[] => from(typeof document === 'undefined' ? undefined : Object.getPrototypeOf(document), names);
