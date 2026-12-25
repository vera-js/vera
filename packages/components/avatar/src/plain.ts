/**
 * **The `./plain` entry: your own `<img>` in `<span data-vera-avatar>`, with initials where there is no picture or it fails, no element of ours and no core.** The look is
 * `avatar.css`, which the page links. The script writes the picture's state on it and adds one part, the fallback, only while there is no picture to show. Importing this
 * serves the document (its one side effect); `adopt(root)` a shadow root. One that is added later is heard by the start of an animation of nothing, a frame after it is in the page.
 */
import { adoptRules, listenIn } from '@verajs/components-utils';
import { watchAvatars } from './avatar/checks.js';
import { hueOf, initialsOf } from './avatar/initials.js';
import { following, PLAIN, namingOf } from './avatar/picture.js';
import type { Fallback } from './types.js';

/** On a root: it is listened to. On an avatar: it is served. Either by whichever copy of this file came first. */
const KEY = '_$veraAvatarPlain$';
const HEARD = 'vera-avatar-heard';
const NAME = 'data-vera-name';
const SVG = 'http://www.w3.org/2000/svg';

/** Nobody in particular. */
const person = (doc: Document): Element => {
  const svg = doc.createElementNS(SVG, 'svg');
  for (const [name, value] of [['viewBox', '0 0 24 24'], ['fill', 'currentColor'], ['aria-hidden', 'true']] as const) svg.setAttribute(name, value);
  const head = svg.appendChild(doc.createElementNS(SVG, 'circle'));
  for (const [name, value] of [['cx', '12'], ['cy', '8'], ['r', '4']] as const) head.setAttribute(name, value);
  svg.appendChild(doc.createElementNS(SVG, 'path')).setAttribute('d', 'M4 20a8 6 0 0 1 16 0z');
  return svg;
};

const draw = (avatar: Element, shown: Fallback): void => {
  const now = avatar.querySelector(':scope > [data-vera-avatar-fallback]');
  if (shown === null) {
    now?.remove();
    return;
  }
  const { name, speaks } = namingOf(avatar.getAttribute(NAME), shown);
  const doc = avatar.ownerDocument;
  const next = doc.createElement('span');
  next.setAttribute('data-vera-part', 'fallback');
  next.setAttribute('data-vera-avatar-fallback', name === '' ? '' : String(hueOf(name)));
  next.setAttribute('translate', 'no');
  if (speaks) {
    next.setAttribute('role', 'img');
    next.setAttribute('aria-label', name);
  } else next.setAttribute('aria-hidden', 'true');
  next.append(name === '' ? person(doc) : initialsOf(name));
  if (now === null) avatar.append(next);
  else if (!now.isEqualNode(next)) now.replaceWith(next);
};

const serve = (avatar: Element & { [KEY]?: true | undefined }): void => {
  if (avatar[KEY] || avatar.closest('vera-avatar') !== null) return;
  avatar[KEY] = true;
  const release = following(
    avatar,
    'data-vera-fallback-delay',
    (shown) => {
      if (avatar.matches(PLAIN)) return draw(avatar, shown);
      /** Its mark was taken off: it is the page's own again, with nothing of ours in it. Marked again, it is heard again. */
      release?.();
      avatar[KEY] = undefined;
      return draw(avatar, null);
    },
    [NAME, 'data-vera-avatar'],
  );
};

const onStart = (event: Event): void => {
  if ((event as AnimationEvent).animationName === HEARD) serve(event.target as Element);
};

/** Serves `root` (a document or a shadow root); asked again, what was added since. `avatar.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  const first = listenIn(root, KEY, ['animationstart'], onStart);
  if (first) adoptRules(root, `:where(${PLAIN}){animation:${HEARD} 1ms}@keyframes ${HEARD}{}`);
  for (const avatar of root.querySelectorAll(PLAIN)) serve(avatar);
  if (__DEV__ && first) watchAvatars(root);
};

if (typeof document !== 'undefined') adopt(document);
