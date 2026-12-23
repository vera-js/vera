# The docs site

The pages of verajs.dev, as a Vera CMS library drawn with Vera's own components.

| File | What it is |
| --- | --- |
| `content/` | The pages, in Markdown. A folder is a section, and its `_index.md` is the section's page |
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
node docs/site/publish.js my-site
python3 -m http.server --directory my-site
```

Then open `http://localhost:8000/docs/`. It needs `veracms`, which is not among this repository's dependencies yet.
