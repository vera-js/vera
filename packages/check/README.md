# @verajs/check

Reads a folder that uses VeraJS and names the mistakes it finds: the file, the line, what is wrong and what to write instead.
It reads files and does nothing else. None of the app's code runs, nothing is written, and it opens no connection.

**Not on npm yet.**

```sh
npx -p @verajs/check -p @babel/parser vera-check [folder] [--root <dir>] [--json]
```

- **`@babel/parser` is optional.** `npx` does not fetch an optional peer, so the line above names it. Without it the pages and
  `package-lock.json` are still read, and the JavaScript and TypeScript files are listed as not read. In a project:
  `npm install --save-dev @verajs/check @babel/parser`.
- **What it reads**: `.html` pages with the module scripts in them, `.js`, `.ts`, `.jsx` and `.tsx` files, and `package-lock.json`.
  Left out: `node_modules`, `dist`, hidden folders, `.min.js` and `.d.ts` files, and links. A folder you name is read, whatever
  it is called.
- **What it could not read is always said**, with the reason.
- **`--root`** is the folder the site's `/` is, where it is not the one checked: `--root public`.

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
| `check-no-renderer` | A component draws with core, and nothing its page loads imports `wire`, so nothing puts it on the page. Said only where every module the page loads was read. |
| `check-two-cores` | A warning: two copies of `@verajs/core`, in one import map or in `package-lock.json`. |

It reads only a map that names a package of ours, so a bundler's page is left alone.

## What it does not see

- `wire` taken by a re-export or by `import * as`, or imported by a whole address (`https://…/@verajs/inserts@0.5/…`).
- An import map a script writes or a server fills in: the page is listed as not read.
- A bundle of ours at another version than the one this release knows: listed as not read.
- A module the page loads from somewhere else than this folder, unless it is a bundle of ours.
