import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-tree>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
const FILES =
  '<ul>' +
  '<li><span>src</span><ul>' +
  '<li><span>index.ts</span></li>' +
  '<li aria-expanded="false"><span>components</span><ul><li><span>tree.ts</span></li><li><span>menu.ts</span></li><li><span>tabs.ts</span></li></ul></li>' +
  '<li><span>styles.ts</span></li>' +
  '</ul></li>' +
  '<li aria-expanded="false"><span>tests</span><ul><li><span>tree.test.mjs</span></li></ul></li>' +
  '<li><span>README.md</span></li>' +
  '</ul>';

export const treeDemo = {
  ask: 'Judge the keys and the look: Up and Down, Right to open or step in, Left to close or step out to the parent, Home and End, and type a name to jump. Close a branch while an item inside it has focus: focus should land on the branch. Try find-in-page (Ctrl+F) for "menu.ts" with its branch closed.',
  states: [
    {
      title: 'Your own nested list',
      note: 'Before the script runs this is a readable nested list; two branches are served closed',
      markup: `<vera-tree aria-label="Files">${FILES}</vera-tree>`,
    },
    {
      title: 'Navigation, with links',
      note: 'No selection: the link to the current page is aria-current="page", and Enter follows a link',
      markup:
        '<vera-tree aria-label="Docs"><ul>' +
        '<li><a href="#start">Getting started</a><ul><li><a href="#install">Install</a></li><li><a href="#first">Your first component</a></li></ul></li>' +
        '<li><a href="#guides">Guides</a><ul><li><a href="#styling">Styling</a></li><li><a href="#forms">Forms</a></li></ul></li>' +
        '</ul></vera-tree>',
    },
    {
      title: 'Single selection',
      note: 'A press, Enter or Space chooses one item',
      markup: `<vera-tree aria-label="Files" selection="single">${FILES}</vera-tree>`,
    },
    {
      title: 'Multiple selection, with guide lines',
      note: 'Ctrl or Cmd with a press, or Space, adds to the selection; a line runs down each group',
      markup: `<vera-tree aria-label="Files" selection="multiple" data-vera-guides>${FILES}</vera-tree>`,
    },
    {
      title: 'Checkboxes',
      note: 'A branch is checked, unchecked or mixed as its items are, and a press on it checks them all; "keys" is disabled and stays as it is, the text of "Help" is a link and its box is not, and Shift with a press checks a range',
      markup:
        '<vera-tree aria-label="Back up" selection="checkbox"><ul>' +
        '<li><span>Photos</span><ul><li aria-checked="true"><span>Summer</span></li><li><span>Winter</span></li></ul></li>' +
        '<li aria-checked="true" aria-expanded="false"><span>Mail</span><ul><li><span>Inbox</span></li><li><span>Sent</span></li></ul></li>' +
        '<li><span>Settings</span><ul><li><span>theme</span></li><li aria-disabled="true"><span>keys</span></li></ul></li>' +
        '<li><a href="#help">Help</a></li>' +
        '</ul></vera-tree>',
    },
    {
      title: 'Renaming in place',
      note: 'F2 on an item; LICENSE is a name already taken. Enter keeps, Escape puts it back, a press elsewhere keeps a valid name',
      markup:
        '<vera-tree aria-label="Files" renamable rename-label="New name for {name}" rename-empty-message="A file needs a name" rename-taken-message="There is a {name} here already" rename-undone-message="The name was not changed. {message}"><ul>' +
        '<li><span>README.md</span></li><li><a href="#license">LICENSE</a></li>' +
        '</ul></vera-tree>',
    },
    {
      title: 'Moving into a branch',
      note: 'Drag a label onto a branch, or Ctrl+X on an item and Ctrl+V on a branch; Escape unmarks. A drag that stays on a closed branch opens it',
      markup: `<vera-tree aria-label="Files" movable accepts-files selection="multiple" moved-message="{count} put into {place}" cut-message="{count} taken" unmoved-message="Nothing moved">${FILES}</vera-tree>`,
    },
    {
      title: 'Moving between two items',
      note: 'Drag to the edge of a label for a line, or to its middle for into. At the end of a branch the pointer\'s place from left to right picks how deep. Alt with an arrow moves the focused item. The dots are a button for the pointer alone: pressing it leaves focus where it was',
      markup:
        '<vera-tree aria-label="Pages" movable="between" selection="multiple" placed-message="{count} put into {place}, place {position} of {total}"><ul>' +
        '<li><span>Home</span></li>' +
        '<li><span>Guides<button type="button" tabindex="-1" aria-hidden="true">…</button></span><ul><li><span>Install</span></li><li><span>First steps</span></li></ul></li>' +
        '<li aria-expanded="false"><span>Archive</span><ul><li><span>2025</span></li></ul></li>' +
        '<li><span>Contact</span></li>' +
        '</ul></vera-tree>',
    },
    {
      title: 'In a form',
      note: 'With @vera-components/tree/form imported first, a named selecting tree submits its chosen data-values, and required blocks an empty submission with required-message; on this page, which loads the plain entry, the attributes are inert',
      markup:
        '<form><vera-tree aria-label="Toppings" selection="multiple" name="topping" required required-message="Choose at least one topping"><ul>' +
        '<li data-value="basil"><span>Basil</span></li><li data-value="olives"><span>Olives</span></li><li data-value="chili"><span>Chili</span></li>' +
        '</ul></vera-tree></form>',
    },
    {
      title: 'A lazy branch',
      note: 'Opening "remote" fires treeload and marks it busy; nothing on this page answers, so it stays busy (an app fills the group, and the count is announced)',
      markup:
        '<vera-tree aria-label="Remote" loaded-message="{count} files loaded"><ul>' +
        '<li aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li>' +
        '<li><span>local</span></li>' +
        '</ul></vera-tree>',
    },
  ],
  interactive: [{ part: 'rename', how: 'Focus an item under "Renaming in place" and press F2.' }],
} as const satisfies ComponentDemo;
