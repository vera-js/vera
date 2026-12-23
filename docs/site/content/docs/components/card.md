---
title: Card
entry-id: veracard01
entry-type: component
status: published
summary: A box that holds one thing, such as a product, an article or a person.
package: card
---
## Write it

Add `data-vera-card` to your own element, and mark the parts you want. Every part is optional.

```html
<article data-vera-card="raised">
  <header data-vera-part="header">
    <h3 data-vera-part="title">The harbor</h3>
    <p data-vera-part="description">Twelve photographs at dawn.</p>
  </header>
  <p>Taken over one week in October.</p>
  <footer data-vera-part="footer"><button type="button">Save</button></footer>
</article>
```

- `raised` adds a shadow. Leave the value out for a flat card.
- `header`, `footer` and `media` must be direct children of the card.

## Add a picture

Mark the image `media`. It runs to the edges of the card. As the first or last child, it takes the card's round corners too.

```html
<article data-vera-card="raised">
  <img data-vera-part="media" src="harbor.jpg" alt="" width="600" height="300">
  <p>Taken over one week in October.</p>
</article>
```

## Make the whole card a link

Mark the link in the title. A press anywhere on the card then follows it.

```html
<header data-vera-part="header">
  <h3 data-vera-part="title"><a data-vera-part="link" href="/harbor">The harbor</a></h3>
  <p data-vera-part="description">Twelve photographs at dawn.</p>
</header>
```

Other buttons and links in the card still work by themselves, so keep them few. People can't select the text of such a card by dragging over it.

## Change the space inside

Set `--vera-card-padding` in your CSS. It is 1.5em without it.

## Style it before the script runs

On a page that your server sends, load the package's `card.css` in the page's head. For a shadow root, call `adopt(root)` from the package.
