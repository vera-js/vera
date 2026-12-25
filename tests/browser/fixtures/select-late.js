/** `<vera-select>` for a frame whose page is written in pieces (`../select-late-options.test.js`): the module defines it whenever it lands. */
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
/** After the line above: a select already in the page draws the moment it is defined, and an `import` would define it first. */
await import('@vera-components/select');
