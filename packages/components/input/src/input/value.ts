/**
 * **`value`, as on a plain input: the property is the current text, the attribute the default.** Nothing is kept twice:
 * the getter reads the input inside, the setter writes it, and the only text held on the host is one given while there
 * is no input for it, dropped once an input has it.
 *
 * `value` is no declared attribute: a declared one would answer with the attribute's text after the user has typed. An
 * accessor cannot travel in `define`'s `methods` (they are copied by value, which would call the getter), so the class
 * is built unregistered and the accessor put on its prototype before the tag is registered: an element already in the
 * page is set up inside that registration.
 */
import { writeField } from '@verajs/components-utils';
import { FOLLOWED } from './decide.js';
import { inputOf, isOurs, put } from './served.js';
import type { InputElement, InputHost } from '../types.js';

/**
 * Gives the input a text that waited for one. By the prototype's setter (`writeField`): React keeps one of its own on a
 * controlled input. Dropped first: the write throws where the platform's does (a text on `type="file"`).
 */
export const giveWaiting = (host: InputHost, input: HTMLInputElement): void => {
  const text = host._$inputWaiting$;
  if (typeof text !== 'string') return;
  host._$inputWaiting$ = null;
  writeField(input, text);
  host._$inputShow$?.();
};

const VALUE: PropertyDescriptor = {
  get(this: InputHost): string {
    return this._$inputWaiting$ ?? inputOf(this)?.value ?? '';
  },
  /**
   * Null and undefined are no text (a plain input reads undefined as the word): a JSX prop with nothing in it is undefined. Before
   * the first draw they are nothing given, so the `value` attribute still says the default.
   */
  set(this: InputHost, value: unknown) {
    const nothing = value === null || value === undefined;
    const text = nothing ? '' : `${value}`;
    const input = inputOf(this);
    if (input !== null && !(isOurs(input) && this._$inputWaiting$ !== null)) {
      /** The hydrating page gives the text its server drew: the user may have typed since, so it is no write. Once. */
      const served = this._$inputServed$ === true && input.getAttribute('value') === (nothing ? null : text);
      if (this._$inputServed$) this._$inputServed$ = false;
      if (served) return;
      this._$inputWaiting$ = text;
      giveWaiting(this, input);
      return;
    }
    /** No input, or a server's that is not taken over yet: the first draw makes this its default text. */
    this._$inputWaiting$ = nothing ? undefined : text;
  },
  configurable: true,
  enumerable: true,
};

/** Registers the class `define` built under `tag`, with `value` on it, and returns the class that serves the tag. */
export const register = (tag: string, Class: CustomElementConstructor) => {
  Object.defineProperty(Class.prototype, 'value', VALUE);
  customElements.define(tag, Class);
  return customElements.get(tag) as unknown as { new (): InputElement; prototype: InputElement };
};

/**
 * The same for a class that `register` never had, from an element of it: on the class that `define` built, the one straight on `HTMLElement`, so a
 * page's class over it keeps its own `value` and has this one as `super.value`.
 */
export const giveValue = (host: InputHost): void => {
  let built = Object.getPrototypeOf(host) as object;
  for (let next: object; (next = Object.getPrototypeOf(built) as object) !== HTMLElement.prototype; ) built = next;
  if (!Object.hasOwn(built, 'value')) Object.defineProperty(built, 'value', VALUE);
};

/** `el.value = …` on an element made before its tag was defined is a property of its own, which hides the accessor: handed over, once. */
export const handOver = (host: InputHost): void => {
  const own = host as { value?: unknown };
  const { value } = own;
  delete own.value;
  own.value = value;
};

/**
 * **The default text the rendered input starts with, taken once**: one given before the first draw, else the host's
 * attribute, else `before`, what the input it takes over from had (a server's, or its own when the element comes back).
 */
export const firstText = (host: InputHost, before: string | null): string | null => {
  const given = host._$inputWaiting$;
  host._$inputWaiting$ = null;
  return given ?? host.getAttribute('value') ?? before;
};

/**
 * **The text of our input from before the element was taken out**, typed or written by a script, also while it was out: the next draw makes a new
 * input, which starts at the default. Undefined where it is the default. A file input's text is the browser's alone.
 */
export const textBefore = (host: InputHost, input: HTMLInputElement | null): string | undefined =>
  host._$inputWaiting$ === null && input !== null && input.type !== 'file' && input.value !== input.defaultValue ? input.value : undefined;

/**
 * **A server's input, taken over before the first draw.** A page that gives these as properties (every JSX prop is one)
 * leaves no attribute on the host, and its own hydration gives them again only after this element's: until then the
 * server's input says them, so nothing is taken off it and written back, and what was typed stays.
 */
export const takeOver = (host: InputHost, input: HTMLInputElement): void => {
  for (const name of FOLLOWED) if ((host[name] ?? null) === null && input.hasAttribute(name)) host[name] = input.getAttribute(name);
  if (typeof host._$inputWaiting$ !== 'string' && !host.hasAttribute('value')) host._$inputServed$ = true;
};

/** The host's `value` attribute changed: our input's default follows, which moves its text only until the user has typed. */
export const followDefault = (host: InputHost): void => {
  const input = inputOf(host);
  if (input === null || !isOurs(input)) return;
  put(input, 'value', host.getAttribute('value'));
  host._$inputShow$?.();
};
