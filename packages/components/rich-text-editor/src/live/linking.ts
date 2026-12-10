/**
 * **Links, where the user meets them**: an address pasted over chosen text links it, rather than taking its place, as Gutenberg, Google Docs
 * and most editors do. The paste runs the `link` command by its name, as a button's press does, so the page's `beforeformat` can refuse it
 * and the address is held to the command's own rules (http, https, mailto, tel). Anything else pasted is ProseMirror's.
 */
import { Plugin, TextSelection } from 'prosemirror-state';

/** One address and nothing else, with a scheme: a relative path pasted as text is text. */
const ADDRESS = /^(?:https?:\/\/|mailto:|tel:)\S+$/i;

export type LinkingOptions = {
  /** A command by its name, as a button's press runs it: the page is asked first. */
  run: (name: string, value?: string) => boolean;
};

export const linking = ({ run }: LinkingOptions): Plugin =>
  new Plugin({
    props: {
      handlePaste: (view, event) => {
        const { selection } = view.state;
        if (selection.empty || !(selection instanceof TextSelection)) return false;
        const text = event.clipboardData?.getData('text/plain').trim() ?? '';
        if (!ADDRESS.test(text)) return false;
        /** Refused by the page, or an address the command will not take: nothing is pasted, the chosen text stays. */
        run('link', text);
        return true;
      },
    },
  });
