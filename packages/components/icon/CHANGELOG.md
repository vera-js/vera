# @vera-components/icon

## 0.1.1

### Patch Changes

- f4e8ceb: An icon by `src` is `1em` by `1em` unless the page sizes it. It had no size, so an engine drew it 300 by 150.
- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
