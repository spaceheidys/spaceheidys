export const DEFAULT_BACKGROUND_MIN_KB = 500;

export function isHeavyUnoptimizedImage(file: Pick<File, "type" | "size">, minKb: number) {
  return /^image\/(jpeg|jpg|png)$/i.test(file.type) && file.size >= minKb * 1024;
}

export function largestBackgroundsFirst<T extends { file: Pick<File, "size"> }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.file.size - a.file.size);
}