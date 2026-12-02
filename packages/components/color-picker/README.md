# @vera-components/color-picker

`<vera-color-picker>`: A color, typed or picked: your text field, and an area, a hue and an alpha slider that write one CSS color into it. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/color-picker';

wire([renderer]);
document.body.innerHTML = '<vera-color-picker></vera-color-picker>';
```
