# @vera-components/calendar

## 0.1.1

### Patch Changes

- 176c419: A `name` given as a property, as JSX gives it, names the form entry. The date was not sent.
- 9545364: `selection="range"` chooses a first and a last day, and `selection="multiple"` several. `week-numbers` begins each row with its ISO 8601 number, `months` shows up to 12 months side by side, and `month-menus` puts two selects in place of the title. A calendar emptied by a script stays empty when the page is gone back to.
- d960129: `@verajs/renderer` is a peer dependency of the components that draw. They always needed it wired and did not say so, so a page that installed one alone showed nothing. The components that draw nothing no longer show the line in their README.
