/** A file, and the folder it was dropped in: `''`, or `'Trip/Day 1/'`. */
export type DroppedFile = { file: File; folder: string };

/** Every file under the dropped entries, in tree order. A folder answers in batches, and an empty batch is its end. */
export const filesIn = async (entries: readonly FileSystemEntry[], folder = ''): Promise<DroppedFile[]> => {
  const files: DroppedFile[] = [];
  for (const entry of entries)
    if (entry.isFile) files.push({ file: await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)), folder });
    else {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      const inside: FileSystemEntry[] = [];
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (batch.length === 0) break;
        inside.push(...batch);
      }
      files.push(...(await filesIn(inside, `${folder}${entry.name}/`)));
    }
  return files;
};
