# @vera-hooks/light-dismiss

Outside-press and Escape dismissal for a widget's open region, headless: no markup and no styles.

```js
import { lightDismiss } from '@vera-hooks/light-dismiss';
```

- **`lightDismiss(element, onDismiss)`**: installed only while activated; recognizes the element's own subtree
  through `composedPath()` (correct across shadow boundaries); releases its document listeners on unmount through
  core's cleanup contract. It returns `{ activate, deactivate }`, both idempotent and cheap, so a widget calls them on
  every open and every close.

A whole page, from opening a panel to an outside press closing it:

<!-- recipe -->
```js
import { lightDismiss } from '@vera-hooks/light-dismiss';

const panel = document.createElement('div');
panel.textContent = 'Filters';
panel.hidden = true;
document.body.append(panel);

const dismiss = lightDismiss(panel, () => {
  panel.hidden = true;
  dismiss.deactivate();
});

panel.hidden = false;
dismiss.activate(); // on every open

document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); // a press outside closes it
```

The element may be any `HTMLElement`; `LifecycleElement` is the type of one core's `init()` sets up.

An Escape pressed while text is being composed (an IME) is left to the input method.

It imports nothing from `@verajs/core`: it reaches core only through the element's structural cleanup contract.
