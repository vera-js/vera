---
'@verajs/jsx': patch
'@verajs/renderer': patch
---

On a component's tag, HTML's global attributes with no property of that spelling stay attributes: `<x-a tabindex="-1">`
takes focus now, where it set a property `tabindex` that nothing reads. The same goes for `accesskey`, `contenteditable`,
`customelementregistry`, `elementtiming`, `enterkeyhint`, `exportparts`, `headingoffset`, `headingreset`, `inputmode`,
`virtualkeyboardpolicy`, `writingsuggestions`, and microdata's `itemid`, `itemprop`, `itemref`, `itemscope` and
`itemtype`, in JSX and in `@verajs/renderer/tag`. `tabIndex` works as before. A component with a prop of its own under
one of these names now receives a string attribute: rename the prop, or pass it as `.itemid={value}`.
