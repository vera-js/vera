/** **The sheet of `<vera-file-browser>`**, zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. The
 * tree, the list and the menus bring their own. */
import { BORDER, drawn, FG_MUTED, FILE, FOCUS, FOLDER, RADIUS, SHOWN } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraFileBrowser$';

const part = (name: string, more = ''): string => `:where([data-vera-file-browser] [data-vera-part="${name}"]${more})`;
const look = (name: string): string => `:where([data-vera-file-browser]:not([data-vera-look="none"]) [data-vera-part="${name}"])`;

/** The element's own width decides, not the window's: it may stand in a side panel. */
export const LOOK =
  /** The engine's own frame for a dialog, which a page's reset takes away. */
  `${look('dialog')},${look('conflict')}{padding:1rem;border:1px solid ${BORDER};border-radius:${RADIUS}}` +
  `${look('empty')}{color:${FG_MUTED}}` +
  `${look('message')}:where(:has(>button:not([hidden]))${SHOWN}){display:flex;gap:.5rem;align-items:center;margin-block:.5rem;padding:.25rem .5rem;border:1px solid ${BORDER};border-radius:${RADIUS}}` +
  /* From here on, what holds with the look off too. */
  `:where([data-vera-file-browser]${SHOWN}){display:block;container-type:inline-size}` +
  `${part('body', SHOWN)}{display:grid;grid-template-columns:minmax(10rem,1fr) minmax(0,3fr);gap:1rem}` +
  `@container (width<36rem){${part('body')}{grid-template-columns:minmax(0,1fr)}${part('folders')}{max-block-size:12rem;overflow:auto}}` +
  /** The engine's own for a dialog, which a page's reset takes away. */
  `${part('dialog')},${part('conflict')}{margin:auto}` +
  `${part('contents')}{min-inline-size:0}` +
  `${part('tools', SHOWN)}{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-block:.5rem}` +
  `${part('rows')}>:where(ul){min-block-size:12rem;max-block-size:70vh}` +
  `${part('empty')}:where([hidden]),${part('undo')}:where([hidden]),${part('dismiss')}:where([hidden]){display:none}` +
  `${part('uploads')} :where(ul){list-style:none;margin:0;padding:0}` +
  `${part('uploads')} :where([hidden]),${part('upload')}:where([hidden]){display:none}` +
  `${part('folder', ':empty')}::before,${part('file', ':empty')}::before{${drawn(FOLDER, '1.1em')};display:inline-block;opacity:.6;vertical-align:-.15em}` +
  `${part('file', ':empty')}::before{clip-path:${FILE}}` +
  `${part('thumbnail')}{inline-size:2.5rem;block-size:2.5rem;object-fit:cover;vertical-align:middle}` +
  `:where([data-vera-file-browser] [layout="grid"] [data-vera-part="thumbnail"]${SHOWN}){display:block;inline-size:6rem;block-size:6rem}` +
  ':where([data-vera-file-browser] [data-vera-cut]){opacity:.5}' +
  `:where([data-vera-file-browser] [data-vera-part="contents"][data-vera-drop],[data-vera-file-browser] [data-vera-part="rows"] [data-vera-drop]){outline:2px solid ${FOCUS};outline-offset:-2px}`;
