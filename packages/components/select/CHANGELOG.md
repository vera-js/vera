# @vera-components/select

## 0.1.1

### Patch Changes

- 94bfec5: A disabled select shows no remove buttons, and a remove button pressed just before it was disabled removes nothing. A key pressed on a remove or clear button belongs to that button: the list stays closed and no pill goes (Tab still closes an open list). When a pill is removed with its focused button, focus moves to the next pill's button, else the one before, else the trigger. One match is announced as "1 option". The remove and clear buttons are 24px, and the active row has an outline in forced-colors mode. It takes the listbox and light-dismiss fixes of this release.
  
  `change` is no longer `composed`, as a native control's is not: a listener outside the shadow root that holds the select no longer hears it (`input` still crosses).
- Updated dependencies [94bfec5]
  - @vera-hooks/listbox@0.1.1
