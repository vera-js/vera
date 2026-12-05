/**
 * **What a package does again when a component was moved to another root of its document.** Core keeps a component moved
 * in one step (no teardown, no setup, no effect run again) and calls its `_$n$`; the node may now sit in another shadow
 * root, which sees only the sheets it adopts itself.
 *
 * - **Once per class and `key`, on the class's prototype**, so creating a component writes nothing: creation is common and
 *   a move to another root is rare. The flag and the call are OWN properties: a subclass registers its own, and its
 *   parent's calls skip it (the prototype check), as each class's sheets are its own.
 * - **Only a class core wrapped** is ever called, and every one has an own `connectedCallback`: core's wrapper of
 *   `customElements.define` installs one on each class it is handed, a subclass that adds nothing included. A
 *   built-in host given to `init` is neither: the platform's prototypes are never written on.
 * - Every registration calls the one before it, so two packages, or two sheets of one, share a class.
 */
type Prototype = Record<string, unknown> & { _$n$?: () => void };

/** The first registration of `key` on a class: out of the function above it, so a later component's call makes no closure. */
const register = <Host extends Node, Value>(proto: Prototype, key: string, run: (host: Host, key: string, value: Value) => void, value: Value) => {
  proto[key] = true;
  const before = proto._$n$;
  proto._$n$ = function (this: unknown) {
    before?.call(this as Prototype);
    if (Object.getPrototypeOf(this) === proto) run(this as Host, key, value);
  };
};

/**
 * Has `run(host, key, value)` called after a kept move of any component of `host`'s class.
 *
 * @param host The component
 * @param key A `_$…$` string naming what is done (one per package and sheet)
 * @param run Must be safe to call where it has nothing to do: every kept move calls it, a reorder in one list included
 * @param value Handed to `run`
 */
export const afterMove = <Host extends Node, Value>(host: Host, key: string, run: (host: Host, key: string, value: Value) => void, value: Value): void => {
  const proto = Object.getPrototypeOf(host) as Prototype;
  if (!Object.hasOwn(proto, key) && Object.hasOwn(proto, 'connectedCallback')) /*@__NOINLINE__*/ register(proto, key, run, value);
};
