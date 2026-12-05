# @vera-hooks/listbox

The select behavior, headless: no markup and no styles. `@vera-components/select` is built on it; anyone building
their own component gets the same contracts without re-deriving them.

```js
import { listbox } from '@vera-hooks/listbox';
```

- **`listbox(element, config)`**: options, filtering, single/multi selection, the keyboard walk (disabled rows
  skipped, wrapping), open/close with dismissal (`@vera-hooks/light-dismiss`), and imperative wiring for
  user-supplied markup (`attach`). State is a `createStore` store, so a host template that reads it re-renders on
  exactly what it read.

A whole page, a picker with its own markup:

<!-- recipe -->
```js
import { wire, init, html } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { spread } from '@verajs/renderer/spread';
import { listbox } from '@vera-hooks/listbox';

wire([renderer]);

class FlavorPicker extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      const select = listbox(this);
      select.setOptions([
        { value: 'vanilla', label: 'Vanilla' },
        { value: 'pistachio', label: 'Pistachio' },
      ]);

      return () => html`
        <button type="button" role="combobox" aria-haspopup="listbox" aria-controls="listbox"
          ${spread(select.triggerStamps())}
          @click=${select.handlers.onTriggerClick} @keydown=${select.handlers.onTriggerKeydown}>
          ${select.state.value[0]?.label ?? 'Pick a flavor'}
        </button>
        <ul id="listbox" role="listbox" ?hidden=${!select.state.open} @click=${select.handlers.onListClick}>
          ${select.matches().map((option, index) => html`
            <li role="option" data-index=${index} aria-selected=${String(select.chosen(option))}>${option.label}</li>`)}
        </ul>`;
    });
  }
}
customElements.define('flavor-picker', FlavorPicker);
document.body.innerHTML = '<flavor-picker></flavor-picker>';
```

`@verajs/core` and `@vera-hooks/light-dismiss` stay external in every build: a controller's stores must live in the
same core the app renders with. On a CDN page the import map resolves them; under a bundler the dependency dedupes.
