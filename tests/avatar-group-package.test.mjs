/**
 * **@vera-components/avatar-group: importing it registers nothing and says nothing, and its one export is `adopt`** (written by
 * `scripts/new-package.mjs`; the rows are `attribute-package.mjs`'s). The adoption itself is read in a browser.
 */
import { attributePackage } from './attribute-package.mjs';

await attributePackage('avatar-group', import.meta.url);
