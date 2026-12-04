// In-memory registry of the source files for the current project: fileId -> { blob, url, name, dur }
const files = new Map();

export const addFile = (id, info) => files.set(id, info);
export const getFileInfo = (id) => files.get(id);
export const getBlob = (id) => files.get(id).blob;
export const getUrl = (id) => (files.get(id) ? files.get(id).url : '');
export function removeFile(id) {
  const f = files.get(id);
  if (f) URL.revokeObjectURL(f.url);
  files.delete(id);
}
export function clearAll() {
  files.forEach((f) => URL.revokeObjectURL(f.url));
  files.clear();
}
export const allFiles = () => [...files.entries()];
