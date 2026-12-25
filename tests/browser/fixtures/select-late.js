/** `<vera-select>` for a frame whose page is written in pieces (`../select-late-options.test.js`): the module defines it whenever it lands. */
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';

wire([renderer, styles]);
