# The docs site

The pages of verajs.dev, as a Vera CMS library drawn with Vera's own components.

| File | What it is |
| --- | --- |
| `content/` | The pages, in Markdown. A folder is a section, and the `_index` file in it is the section's page |
| `types/` | What a page holds: a section, a page, a component's page or an error's |
| `pages.js` | The templates |
| `publish.js` | Builds the site into a folder |
| `places.js` | The menu and each page's neighbors, until Vera CMS hands them to a template itself |
| `assets/`, `demos/` | The stylesheet, the page's script and the running examples |

A component's page needs only its words. Its examples come from the component's own `demo.ts`, its reference from its
`custom-elements.json`, and the error pages from every package's `diagnostics.json`.

## Build it

```sh
npm run build
(cd docs/site && npm install)
node docs/site/publish.js my-site
python3 -m http.server --directory my-site
```

Then open `http://localhost:8000/docs/`. Vera CMS is installed in this folder only: a root install never brings it.

## Write a component's page

- `package` in the front matter is the folder's name under `packages/components/`.
- **Install** is written from the package itself: what its bundle imports decides whether the page says to wire a renderer.
- `demo` in the front matter names a file of `demos/` to show in place of the package's own examples.
- A state in `demo.ts` may have a `script` beside its `markup`: the lines of a module that has the example's box as `root`.
  It runs once the page's wiring and components are there, and **Code** shows it under the markup.
- A package with no element (`"vera": { "kind": "attribute" }`) has its reference from its `surface.ts`. With no `demo.ts`, the page's first `html` example is the one that runs.
