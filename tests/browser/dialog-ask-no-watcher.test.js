/** **<vera-dialog dismiss="ask">, where the browser has no `CloseWatcher`.** The rows are tests/browser/dialog-ask-rows.js's. */
import './production-skips.js';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { rows } from './dialog-ask-rows.js';

wire([renderer, styles]);
delete window.CloseWatcher;
await import('../../packages/components/dialog/dist/development/vera-dialog-ask.js');
rows('CloseWatcher');
