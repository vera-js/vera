/**
 * **The body of HTML that others wrote**, in a document that loads and runs nothing.
 *
 * A form gives its named fields in place of its own properties, and a document its named forms and images: with `<input name="childNodes">` in it `form.childNodes` is the
 * field, and with `<img name="body">` a parsed page's `body` is the picture (Firefox and WebKit). So the body is asked for by the platform's own getter, and is taken out of its
 * document, which has no named picture then.
 */
export const bodyOf = (html: string, win: Window & typeof globalThis): HTMLElement => {
  const body = Reflect.get(win.Document.prototype, 'body', new win.DOMParser().parseFromString(html, 'text/html')) as HTMLElement;
  body.remove();
  return body;
};

/**
 * `body` with no `id` and no `name` in it, for a reader that keeps neither: every form in it answers for itself then. The fields first, since a form's own methods may be
 * fields until those are done. What is in a `<template>` is left as it is: no reader of a paste looks in one.
 */
export const nameless = (body: HTMLElement): HTMLElement => {
  for (const named of ['[id]:not(form),[name]:not(form)', 'form[id],form[name]'])
    for (const element of body.querySelectorAll(named)) {
      element.removeAttribute('id');
      element.removeAttribute('name');
    }
  return body;
};
