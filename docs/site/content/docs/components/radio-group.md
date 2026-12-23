---
title: Radio group
entry-id: veraradiog
entry-type: component
status: published
summary: One choice from a few options that are all in view.
package: radio-group
---
## Write it

Write a normal group of radios, and put `<vera-radio-group>` around it.

```html
<vera-radio-group appearance="segmented">
  <fieldset>
    <legend>View</legend>
    <label><input type="radio" name="view" value="list" checked> List</label>
    <label><input type="radio" name="view" value="grid"> Grid</label>
  </fieldset>
</vera-radio-group>
```

- Give every radio in the group the same `name`.
- Each radio goes directly inside its `<label>`.
- The `<legend>` names the group.
- The arrow keys choose and wrap at the ends. Home and End go to the first and last.

## Choose how it looks

`appearance` is `segmented`, `button`, `card` or `rating`. Without it, you get plain radios. `orientation="vertical"` stacks them.

## Describe each choice in a card

In a card, mark the name and the description. The description is then read as extra detail, not as part of the name.

```html
<label>
  <input type="radio" name="plan" value="pro">
  <span data-vera-part="title">Pro</span>
  <span data-vera-part="description">Unlimited projects</span>
</label>
```

## Ask for a rating

With `appearance="rating"`, write one radio for each value, in order. The words are hidden from sight, and a screen reader still reads them.

```html
<vera-radio-group appearance="rating" deselect>
  <fieldset>
    <legend>Your rating</legend>
    <label><input type="radio" name="stars" value="1"> 1 star</label>
    <label><input type="radio" name="stars" value="2"> 2 stars</label>
    <label><input type="radio" name="stars" value="3" checked> 3 stars</label>
  </fieldset>
</vera-radio-group>
```

## Let people clear their choice

`deselect` clears the group when someone presses the chosen radio, or presses Space on it. It does nothing if a radio is `required`.

## Show a choice that can't be changed

Put `readonly` on `<vera-radio-group>`, never on a radio. The value is still sent with the form. Say why in the legend, for example "Size (set by your plan)".

Don't check a radio that is also `disabled`. In Safari's engine, Tab then can't reach the group at all.
