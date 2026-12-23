---
title: Mention input
entry-id: vercmentio
entry-type: component
status: published
summary: A text field that suggests names after an @.
package: mention-input
---
## Write it

Put your own field and a `<datalist>` of suggestions inside `<vera-mention-input>`.

```html
<vera-mention-input>
  <label>Comment <textarea name="body"></textarea></label>
  <datalist>
    <option value="ann">Ann Lee</option>
    <option value="bo">Bo Díaz</option>
  </datalist>
</vera-mention-input>
```

- The field is a `<textarea>` or a text `<input>`. It needs a label.
- The form sends plain text, such as `@ann`. Your server finds out who that is.
- The list opens after an `@` at the start of a word, so an email address doesn't open it.
- Up to 100 suggestions show at once.

## Know the keys

- After the first letter, Enter or Tab takes the marked name. The arrow keys go to another.
- Right after the `@` nothing is marked, so Enter is a new line.
- Escape closes the list for that word.

If Enter sends the message, check `event.defaultPrevented` in your `keydown` listener first. It is true when the list used the key.

## Know what was chosen

`mentionselect` comes after a name is written, with `trigger`, `value`, `label` and `option` in `detail`. `beforementionselect` comes before it. Cancel that one to refuse the choice.

## Use more than one sign

```html
<vera-mention-input trigger="@ #">
  <label>Comment <textarea name="body"></textarea></label>
  <datalist data-trigger="@"><option value="ann">Ann Lee</option></datalist>
  <datalist data-trigger="#"><option>urgent</option><option>design</option></datalist>
</vera-mention-input>
```

## Load names from a server

Add `filter="none"`, and write new options at each `mentionquery`. Here `mention` is the element and `people` is its `<datalist>`.

```js
let latest = '';
mention.addEventListener('mentionquery', async ({ detail: { query } }) => {
  latest = query;
  people.setAttribute('aria-busy', 'true');
  const found = await (await fetch(`/people?q=${encodeURIComponent(query)}`)).json();
  if (query !== latest) return;
  people.replaceChildren(...found.map(({ handle, name }) => new Option(name, handle)));
  people.removeAttribute('aria-busy');
});
```

While `aria-busy` is there, the list says "Loading" and no name can be taken by a key.
