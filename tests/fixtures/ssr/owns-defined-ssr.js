import { define, html } from '@verajs/core';
/** The same through define, which sets the static on the class it builds. */
export default define({ tag: 'owns-defined-ssr', ownsChildren: true }, (host) => {
  const seen = [...host.childNodes].filter((node) => node.localName === 'b').length;
  return () => html`<main>${seen}</main>`;
});
