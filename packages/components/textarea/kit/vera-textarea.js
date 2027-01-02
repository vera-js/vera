/**
 * @vera-components/textarea 0.2.4
 *
 * <vera-textarea>: A look for the textarea you write.
 * How it looks is `static styles`, here. What stands in it is the page's own, and it works with no script.
 * The same look as a mark on an element of the page's: the package's own import, or its stylesheet.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';

const options = { tag: 'vera-textarea', attributes: ['scale', 'autosize'], foreignNodes: 'preserve', ownsChildren: true };

export class VeraTextarea extends define({ ...options, shadow: false, register: false }, () => undefined) {
  static dependencies = ['@verajs/core', '@verajs/styles'];
  static hydrationOptional = true;

  static styles = css`
    :host {
      display: contents;
    }
    :host > textarea {
      box-sizing: border-box;
      margin: 0;
      padding: .5em .75em;
      vertical-align: top;
      resize: vertical;
      border-style: solid;
      border-width: max(.0625em,1px);
      border-color: var(--vera-border-control,light-dark(#8a8a96,#686874));
      border-radius: var(--vera-radius,8px);
      background: var(--vera-surface,light-dark(#fff,#17171c));
      color: var(--vera-fg,light-dark(#0f0f14,#f2f2f5));
      font: inherit;
      line-height: 1.5;
      transition: border-color .15s, outline-color .15s;
    }
    :host([scale="sm"]) > textarea {
      font-size: .875em;
    }
    :host([scale="lg"]) > textarea {
      font-size: 1.125em;
    }
    :host > textarea::placeholder {
      color: var(--vera-fg-muted,light-dark(#5f5f6b,#a1a1aa));
      opacity: 1;
    }
    :host > textarea:focus-visible {
      outline: 2px solid var(--vera-focus,var(--vera-accent,light-dark(oklch(.56 .22 280),oklch(.72 .16 280))));
      outline-offset: 2px;
    }
    :host > textarea:is([aria-invalid="true"], :user-invalid) {
      border-color: var(--vera-danger,light-dark(#c4321c,#ff7a66));
    }
    :host > textarea:disabled {
      opacity: .5;
      cursor: not-allowed;
      resize: none;
    }
    @media (prefers-reduced-motion: reduce) {
      :host > textarea {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      :host > textarea:focus-visible {
        outline-color: Highlight;
      }
    }
    :host([autosize]) > textarea {
      field-sizing: content;
      box-sizing: content-box;
      resize: none;
    }
    :host([autosize]) > textarea {
      max-inline-size: -moz-available;
      max-inline-size: -webkit-fill-available;
      max-inline-size: stretch;
    }
    :host([autosize]) > textarea {
      min-inline-size: min(20ch,100%);
    }
    :host([autosize]) > textarea:not([rows]) {
      min-block-size: 2lh;
    }
    :host([autosize]) > textarea[rows="1"] {
      min-block-size: 1lh;
    }
    :host([autosize]) > textarea[rows="2"] {
      min-block-size: 2lh;
    }
    :host([autosize]) > textarea[rows="3"] {
      min-block-size: 3lh;
    }
    :host([autosize]) > textarea[rows="4"] {
      min-block-size: 4lh;
    }
    :host([autosize]) > textarea[rows="5"] {
      min-block-size: 5lh;
    }
    :host([autosize]) > textarea[rows="6"] {
      min-block-size: 6lh;
    }
    :host([autosize]) > textarea[rows="7"] {
      min-block-size: 7lh;
    }
    :host([autosize]) > textarea[rows="8"] {
      min-block-size: 8lh;
    }
    :host([autosize]) > textarea[rows="9"] {
      min-block-size: 9lh;
    }
    :host([autosize]) > textarea[rows="10"] {
      min-block-size: 10lh;
    }
    :host([hidden]:not([hidden="until-found"])) {
      display: none;
    }
  `;
}

if (!customElements.get('vera-textarea')) customElements.define('vera-textarea', VeraTextarea);
