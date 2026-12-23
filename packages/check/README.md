# @verajs/check

Reads a folder that uses VeraJS and names the mistakes it finds: the file, the line, what is wrong and what to write instead.
It reads files and does nothing else. None of the app's code runs, nothing is written, and it opens no connection.

**Not on npm yet.**

```sh
npx -p @verajs/check -p @babel/parser vera-check [folder] [--root <dir>] [--json]
```

- **`@babel/parser` is optional.** `npx` does not fetch an optional peer, so the line above names it. Without it the pages and
  `package-lock.json` are still read, and the JavaScript and TypeScript files are listed as not read. In a project:
  `npm install --save-dev @verajs/check @babel/parser`. Version 7 or 8 will do: 8 asks for Node 22.18, or 24.11 and later, where
  `vera-check` itself asks for 22.1.
- **What it reads**: `.html` pages with the module scripts in them, `.js`, `.ts`, `.jsx` and `.tsx` files, and `package-lock.json`.
  Left out: `node_modules`, `dist`, hidden folders, `.min.js` and `.d.ts` files, and links. A folder you name is read, whatever
  it is called.
- **What it could not read is always said**, with the reason.
- **`--root`** is the folder the site's `/` is, where it is not the one checked: `--root public`. A line such as "it loads
  /app.js, which was not found here" often means it is missing.

| Exit code | Meaning |
| --- | --- |
| 0 | No error. There may be warnings. |
| 1 | At least one error. |
| 2 | No answer: nothing of Vera's was found, nothing could be read, or the command was wrong. |

## What it finds

| Code | What is wrong |
| --- | --- |
| `check-wire-from-inserts` | `wire` imported from `@verajs/inserts` in an app that uses core. Core does not read that registry in production. An app is what its nearest `package.json` holds. |
| `check-import-map` | A module the page loads imports a name the page's import map gives no address for. A warning where only an `import()` asks for it. |
| `check-import-map-ignored` | An import map the browser ignores whole, such as one with a missing comma. |
| `check-wire-order` | A warning: a component is imported above `wire([renderer])` and its tag is already in the page, so it draws nothing there until something it reads changes. Static imports run before every line of their module. |
| `check-no-renderer` | A warning: a component draws with core, and nothing its page loads imports a renderer or wires one, so nothing puts it on the page: there is no `wire`, or only one such as `wire([router({ animate: true })])`. Said only where every module the page loads was read, and where `wire` is given names imported from our packages alone, each as it is or called with its options. |
| `check-unknown-option` | An option its call does not have, such as `initRouter(el, { routes })`: it is ignored in silence. Read in an object written in the call itself, but not in `init()` or `define()`, which a wired module may add options to: development names those on the page. A warning where nothing says which version the app uses. |
| `check-old-init` | An object where `init`'s setup goes: `init(this, { mode: 'open' })`, the form of before core 0.4. A warning where nothing says core's version. |
| `check-two-cores` | A warning: two copies of `@verajs/core`, in one import map or in `package-lock.json`. |

It reads only a map that names a package of ours, so a bundler's page is left alone.

## What it does not see

- `wire` taken by a re-export or by `import * as`, or imported by a whole address (`https://…/@verajs/inserts@0.5/…`).
- Options kept in a variable or spread into the call, those of a route in `addRoutes`, and those of a version this release does not know.
- An import map a script writes or a server fills in: the page is listed as not read.
- A bundle of ours at another version than the one this release knows: listed as not read.
- A module the page loads from somewhere else than this folder, unless it is a bundle of ours.
