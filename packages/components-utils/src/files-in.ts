/** A file, and the folder it was dropped in: `''`, or `'Trip/Day 1/'`. */
export type DroppedFile = { file: File; folder: string };

/**
 * Every file under the dropped entries, in tree order. A folder answers in batches (a hundred in Chromium), and an empty batch is its end. Where
 * `missed` is given, a file or folder that cannot be read (gone meanwhile, or not allowed) is told to it and the rest go on; without it the whole
 * is refused. One array all the way down: a folder of many files is past the arguments a spread can give a call.
 */
export const filesIn = async (entries: readonly FileSystemEntry[], missed?: (entry: FileSystemEntry) => void): Promise<DroppedFile[]> => {
  const files: DroppedFile[] = [];
  const walk = async (some: readonly FileSystemEntry[], folder: string): Promise<void> => {
    for (const entry of some)
      try {
        if (entry.isFile) files.push({ file: await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)), folder });
        else {
          const reader = (entry as FileSystemDirectoryEntry).createReader();
          const inside: FileSystemEntry[] = [];
          for (;;) {
            const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
            if (batch.length === 0) break;
            for (const each of batch) inside.push(each);
          }
          await walk(inside, `${folder}${entry.name}/`);
        }
      } catch (error) {
        if (missed === undefined) throw error;
        missed(entry);
      }
  };
  await walk(entries, '');
  return files;
};
