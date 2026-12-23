/** What a frame of `avatar.test.js` loads: a file, so the production pass gives its imports the `.min` bundles, which it does for no inline script. */
import { wire } from '../../../packages/core/dist/development/vera.js';
import { renderer } from '../../../packages/renderer/dist/development/vera-renderer.js';

wire([renderer]);
await import('../../../packages/components/avatar/dist/development/vera-avatar.js');
