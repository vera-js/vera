---
'@verajs/directives': patch
---

`data-vd-each`, from `@verajs/directives/each`: an element for every item of a list, `<template data-vd-each="todos as todo" data-vd-each-key="todo.id"><li>…</li></template>`. A row keeps its element, focus and typing where its item goes, may write its own item and have state of its own, and is taken over where the server wrote it.
