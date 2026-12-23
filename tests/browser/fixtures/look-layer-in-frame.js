/** What a frame of `look-layer-app-css.test.js` loads: a file, so the production pass gives its imports the `.min` bundles, which it does for no inline script. */
import { wire } from '../../../packages/core/dist/development/vera.js';
import { renderer } from '../../../packages/renderer/dist/development/vera-renderer.js';
import { lists } from '../../../packages/renderer/dist/development/vera-renderer-keyed.js';
import { slots } from '../../../packages/renderer/dist/development/vera-renderer-slots.js';

wire([renderer, lists, slots]);
await import('../../../packages/components/button/dist/development/vera-button.js');
await import('../../../packages/components/command-palette/dist/development/vera-command-palette.js');
await import('../../../packages/components/dialog/dist/development/vera-dialog.js');
await import('../../../packages/components/listbox/dist/development/vera-listbox.js');
await import('../../../packages/components/menu/dist/development/vera-menu.js');
await import('../../../packages/components/tabs/dist/development/vera-tabs.js');
await import('../../../packages/components/toast/dist/development/vera-toast.js');
await import('../../../packages/components/tooltip/dist/development/vera-tooltip.js');
await import('../../../packages/components/tree/dist/development/vera-tree.js');
document.documentElement.setAttribute('data-loaded', '');
