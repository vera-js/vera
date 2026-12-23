---
title: Motion
entry-id: veramotion
status: published
position: 12
summary: Reveal elements as they scroll into view, with one attribute.
---
Say what an element does in `data-vd-motion`.

```html
<h2 data-vd-motion="fade-up">Hello</h2>
```

Then load the starter, which has everything a page of reveals needs in one file.

```js
import { wireDirectives, motion } from '@verajs/motion/starter';

wireDirectives([motion({ play: 0.6 })]);
```

`play` is how long a motion lasts, in seconds. Install `@verajs/motion` to use it. The starter needs no other package.

If the page only reveals elements, a smaller file does it:

```js
import { wireDirectives, motionLite } from '@verajs/motion/starter-lite';

wireDirectives([motionLite({ play: 0.6 })]);
```

## Pick a ready-made motion

- `fade`, `fade-up`, `fade-down`, `fade-left`, `fade-right`
- `zoom-in`, `zoom-out`
- `slide-up`, `slide-down`
- `blur-in`

Each one starts when the element's top is 85% of the way down the window. It runs backward when the element goes back below that line.

## Write your own

Give each property its first and last value.

```html
<div data-vd-motion="{ keyframes: { opacity: '0, 1', 'translate-y': '40px, 0px' } }">…</div>
```

- `play` sets this element's own time, and `ease` its curve.
- `scroll: '60%'` starts it when its top is 60% of the way down the window.
- `'run-once': true` keeps it from running backward.
- `preset` begins from a ready-made one: `{ preset: 'fade-up', keyframes: { opacity: '0% 0.5, 100% 1' } }`.

## Follow the scroll

Write `play: 'scroll'` in place of a number. The element then moves with the page, forward and back. It is plain CSS, so no script runs on each frame.

A browser without scroll timelines shows the element at its end, without moving.

## Follow a class

`when` plays the motion while a selector matches, and runs it backward when it stops. `when: '.open *'` plays elements inside anything with the class `open`.

## Add more

Wire these in the same call:

- **`@verajs/motion/springs`** lets you write `ease: 'spring(0.3)'`.
- **`@verajs/motion/stagger`** starts the children of an element one after the other, with `stagger: 10` on the parent.

```js
import { wireDirectives, motion } from '@verajs/motion/starter';
import { springs } from '@verajs/motion/springs';

wireDirectives([motion({ play: 0.6 }), springs]);
```

## Load the engine once

The starter holds the small engine that finds these attributes. If your page already loads that engine as `@verajs/directives/core`, leave the starter out and wire `motion` into it.

```js
import { wireDirectives } from '@verajs/directives/core';
import { motion } from '@verajs/motion';

wireDirectives([motion({ play: 0.6 })]);
```

Take `wireDirectives` from `@verajs/directives/core` here, not from `@verajs/directives`. If two engines are loaded, the console says `kernel-twice`.

## Respect less motion

When someone asks their system for less motion, nothing moves. A reveal rests at its end. To rest it at its start, write `hold: 'start'`.

## Know what is refused

A value can't load a file, and can't use `position`, `z-index`, `top` and the like. If the markup is all yours, allow them in the script with `allowUrls: true` or `allowPositioning: true` beside `play`.

Nothing under `data-vd-untrusted` moves.

## Send the first frame from a server

If the script loads late, an element can show before its motion begins. `renderHostMotion`, from `@verajs/motion/host-ssr`, writes the first frame into a page on the server. For HTML files on disk, the package's `vera-motion-emit` command does the same.
