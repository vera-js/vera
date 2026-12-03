/** Every file under the dropped entries, in tree order. A folder answers in batches, and an empty batch is its end. */
export const filesUnder = async (entries: readonly FileSystemEntry[]): Promise<File[]> => {
  const files: File[] = [];
  for (const entry of entries)
    if (entry.isFile) files.push(await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)));
    else {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      const inside: FileSystemEntry[] = [];
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (batch.length === 0) break;
        inside.push(...batch);
      }
      files.push(...(await filesUnder(inside)));
    }
  return files;
};
