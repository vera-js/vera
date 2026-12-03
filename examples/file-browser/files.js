/**
 * The files, held in this page in place of a server: replace this file with your requests. A folder is a path that ends in `/`, and `''` is the top.
 * Every answer takes a moment, as a server's does. `pause` is the test's, to hold one back.
 */
const files = new Map(
  [
    ['Pictures/'],
    ['Pictures/Summer/'],
    ['Pictures/beach.jpg', 2_400_000, '2026-07-02'],
    ['Pictures/Summer/sunset.jpg', 3_100_000, '2026-08-14'],
    ['Notes/'],
    ['Notes/ideas 2.md', 1_200, '2026-10-01'],
    ['Notes/ideas 10.md', 900, '2026-11-20'],
    ['README.md', 4_300, '2026-06-01'],
  ].map(([path, size = 0, date = '']) => [path, { size, date }])
);
export const pause = { ms: () => 60 };

export const nameOf = (path) => path.replace(/\/$/, '').split('/').pop();
export const parentOf = (path) => path.slice(0, path.length - nameOf(path).length - (path.endsWith('/') ? 1 : 0));
const wait = (path, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, pause.ms(path));
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

/** What is in `folder`: `{ path, name, folder, size, date }` each. */
export const list = async (folder, signal) => {
  await wait(folder, signal);
  return [...files].filter(([path]) => parentOf(path) === folder).map(([path, { size, date }]) => ({ path, name: nameOf(path), folder: path.endsWith('/'), size, date }));
};
/** Puts what is at `from`, and all below it, at `to`, and answers the pair; refuses where something is there already. */
const put = async (from, to) => {
  await wait(to);
  if (from === to) return [];
  if (files.has(to) || files.has(to.endsWith('/') ? to.slice(0, -1) : `${to}/`)) throw new Error(`${nameOf(to)} is already there`);
  for (const [path, file] of [...files])
    if (path === from || (from.endsWith('/') && path.startsWith(from))) {
      files.delete(path);
      files.set(to + path.slice(from.length), file);
    }
  return [[from, to]];
};
export const rename = (path, name) => put(path, parentOf(path) + name + (path.endsWith('/') ? '/' : ''));
export const move = async (paths, folder) => {
  const moved = [];
  for (const path of paths) moved.push(...(await put(path, folder + nameOf(path) + (path.endsWith('/') ? '/' : ''))));
  return moved;
};
export const create = async (folder, name) => {
  await wait(folder);
  const path = folder + name;
  if (files.has(path)) throw new Error(`${nameOf(path)} is already there`);
  files.set(path, { size: 0, date: new Date().toISOString().slice(0, 10) });
};
export const remove = async (paths) => {
  await wait(paths[0]);
  for (const path of [...files.keys()]) if (paths.some((each) => path === each || (each.endsWith('/') && path.startsWith(each)))) files.delete(path);
};
