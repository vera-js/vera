/**
 * **Which file an example server may send, and where it listens.** Every example server answers through this, so the rule
 * lives in one place: this computer only, and only the built packages and the examples themselves.
 *
 * A page here loads from `/packages/` and `/examples/` and nothing else. Anything else in a checkout is not for a browser:
 * the git folder, a dotfile, notes kept beside the code. So the served folders are named rather than the private ones.
 */
import { realpath } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';

/** The loopback address: without one, node listens on every network the machine is on. */
export const HOST = '127.0.0.1';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SERVED = ['packages', 'examples'];

/**
 * The real path of the file a request names, or `null` when there is none to send: a path that does not decode, one
 * outside the served folders, one with a dot segment or a dotfile, or a link leading out of them. A path ending in `/`
 * is its `index.html`. Never throws.
 *
 * @param {string | undefined} url `request.url`
 * @param {string} root The folder that holds the served ones
 * @returns {Promise<string | null>}
 */
export const servedFile = async (url, root = ROOT) => {
  try {
    const raw = (url ?? '/').split(/[?#]/)[0];
    const segments = decodeURIComponent(raw).split(/[/\\]/).filter(Boolean);
    if (!SERVED.includes(segments[0]) || segments.some((segment) => segment.startsWith('.'))) return null;
    if (/[/\\]$/.test(raw)) segments.push('index.html');
    const file = await realpath(join(root, ...segments));
    const folders = await Promise.all(SERVED.map((folder) => realpath(join(root, folder))));
    return folders.some((folder) => file.startsWith(folder + sep)) ? file : null;
  } catch {
    return null;
  }
};
