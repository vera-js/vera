# @vera-components/scheduler

`<vera-scheduler>`: A calendar of events over days the page writes, each with its list: a month, an agenda and the page's own views, with events moved by a drag, by keys and by a date field. Private until launch.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/scheduler';

wire([renderer]);
document.body.innerHTML = '<vera-scheduler></vera-scheduler>';
```
