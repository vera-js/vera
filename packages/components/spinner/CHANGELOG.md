# @vera-components/spinner

## 0.1.1

### Patch Changes

- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
