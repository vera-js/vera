# @vera-components/markdown-editor

`<vera-markdown-editor>`: a Markdown editor over the textarea you write: formatting buttons, keys, list continuation and paste, with the textarea still the form's Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/markdown-editor';

wire([renderer]);
document.body.innerHTML = '<vera-markdown-editor></vera-markdown-editor>';
```
