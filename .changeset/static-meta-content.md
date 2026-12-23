---
'@verajs/static': patch
---

A template that holds a `<meta>` renders. Static looked for a `<template>`'s content on every element, and a `<meta>`'s
`content` is a string, so any template with a `<meta>` in it threw. A `<form>` with a control named `content` was misread
the same way, and refused a value in that control.
