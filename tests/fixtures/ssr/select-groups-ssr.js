import { init, html } from '@verajs/core';
import '@vera-components/select';

/** The select's README example: its options in the page's markup, the chosen one inside a group. See `tests/ssr-select-described.test.mjs`. */
class SelectGroupsPage extends HTMLElement {
  connectedCallback() {
    init(
      this,
      () => () => html`<vera-select name="flavor" aria-label="Flavor">
        <optgroup label="Classics"><option value="chocolate">Chocolate</option><option value="vanilla" selected>Vanilla</option></optgroup>
        <vera-option value="pistachio">Pistachio</vera-option>
      </vera-select>`
    );
  }
}
customElements.define('select-groups-page', SelectGroupsPage);
