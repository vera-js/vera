# The motion showcase

`@verajs/motion`'s lean host and the modules that ship today, live on one page: presets, the keyframes object form,
springs, stagger, reduced motion, and the refusals. Each demo prints the exact markup that runs it (`<demo-block>`
renders its children *and* prints them, so the code cannot drift from the demo), and each route shows what its wiring
costs in gzip bytes, read from the repo's size snapshot.

Motion is built on directives, never the reverse, so the page imports the directives kernel and wires motion into it:

```js
import { wireDirectives } from '@verajs/directives/core';
import { motionHost } from '@verajs/motion/host';
import { intersection } from '@verajs/motion/intersection';
import { presets } from '@verajs/motion/presets';

wireDirectives([motionHost, intersection, presets]);
```

Buildless, on the **production** bundles by default. Add `?dev` to the address for the development bundles, which name
every refusal (production prints none) and carry the developer's reduced-motion override.

```sh
npm run build
node examples/motion/serve.js   # → http://localhost:5180/examples/motion/
```

Scroll-synced motionHost, pointer, paint, path, sequence and split are not on this page yet: each gets its route when its
lean module lands.
