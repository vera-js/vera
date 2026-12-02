# @vera-components/avatar

`<vera-avatar>`: Wraps the author's own <img> and shows initials when the image is missing or fails to load, with a color from the name. The name is announced exactly once. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/avatar';

wire([renderer]);
document.body.innerHTML = '<vera-avatar></vera-avatar>';
```
