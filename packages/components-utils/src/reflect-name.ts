/**
 * **The host's `name` attribute, written from its property.** The platform names a form entry by the attribute alone, and JSX gives a
 * component its `name` as a property. With `name` a declared attribute the property holds what the markup says until a script writes it, so
 * an attribute nobody wrote over stays. In an effect it follows the property; on a server, which runs no effect, the setup calls it.
 */
export const reflectName = (host: HTMLElement & { readonly name: string | null }): void => {
  /** JSX gives `undefined` for a name left out. */
  const name = host.name ?? null;
  if (name === null) host.removeAttribute('name');
  else if (host.getAttribute('name') !== name) host.setAttribute('name', name);
};
