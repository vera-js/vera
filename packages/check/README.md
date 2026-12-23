# @verajs/check

Reads a folder that uses VeraJS and names the mistakes it finds: the file, the line, what is wrong and what to write instead.
It reads files and does nothing else. None of the app's code runs, nothing is written, and it opens no connection.

**Not on npm yet.**

```sh
npx -p @verajs/check -p @babel/parser vera-check [folder] [--json]
```

- **`@babel/parser` is optional.** `npx` does not fetch an optional peer, so the line above names it. Without it the pages and
  `package-lock.json` are still read, and the JavaScript and TypeScript files are listed as not read. In a project:
  `npm install --save-dev @verajs/check @babel/parser`.
- **What it reads**: `.html` pages with the module scripts in them, `.js`, `.ts`, `.jsx` and `.tsx` files, and `package-lock.json`.
  Left out: `node_modules`, `dist`, hidden folders, `.min.js` and `.d.ts` files, and links. A folder you name is read, whatever
  it is called.
- **What it could not read is always said**, with the reason.

| Exit code | Meaning |
| --- | --- |
| 0 | No error. There may be warnings. |
| 1 | At least one error. |
| 2 | No answer: nothing of Vera's was found, nothing could be read, or the command was wrong. |

## What it finds

| Code | What is wrong |
| --- | --- |
| `check-wire-from-inserts` | `wire` imported from `@verajs/inserts` in an app that uses core. Core does not read that registry in production. |

A re-export and `import * as` of `@verajs/inserts` are not seen.
