/**
 * **The box of a task, drawn over its `[ ]`**: a real checkbox, so it looks and is said as one. A press ticks it, through the editor, as one undo step
 * that the page hears as one `input`. The keys' way is the `tick` command: the box is not in the Tab order, and the caret stays where it is.
 */
import { WidgetType } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';

export class TaskBox extends WidgetType {
  readonly done: boolean;
  /** The task's words, which are its name. */
  readonly words: string;
  readonly locked: boolean;
  constructor(done: boolean, words: string, locked: boolean) {
    super();
    this.done = done;
    this.words = words;
    this.locked = locked;
  }
  override eq({ done, words, locked }: TaskBox): boolean {
    return done === this.done && words === this.words && locked === this.locked;
  }
  override toDOM(view: EditorView): HTMLElement {
    const box = view.dom.ownerDocument.createElement('input');
    box.type = 'checkbox';
    box.tabIndex = -1;
    box.className = 'vera-markdown-task';
    box.setAttribute('data-vera-part', 'task');
    /** The page's form is around it: none of its own, so it is in no form's `elements` and a reset leaves it. */
    box.setAttribute('form', '');
    this.updateDOM(box);
    /** Focus, and the caret, stay where they are. */
    box.addEventListener('mousedown', (event) => event.preventDefault());
    box.addEventListener('click', () => {
      /** Where it stands is asked at the press: an edit above it has moved it since it was drawn. */
      const at = view.posAtDOM(box) + 1;
      const done = (): boolean => view.state.sliceDoc(at, at + 1) !== ' ';
      view.dispatch({ changes: { from: at, to: at + 1, insert: done() ? ' ' : 'x' }, userEvent: 'input.task' });
      /** A plugin's filter may have refused it, and the engine has turned it already. */
      box.checked = done();
    });
    /** The textarea tells the change. */
    for (const type of ['input', 'change']) box.addEventListener(type, (event) => event.stopPropagation());
    return box;
  }
  override updateDOM(dom: HTMLElement): boolean {
    const box = dom as HTMLInputElement;
    box.checked = this.done;
    box.disabled = this.locked;
    box.setAttribute('aria-label', this.words);
    return true;
  }
}
