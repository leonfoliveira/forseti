export class PathUtil {
  /**
   * Compares two paths and returns true if they are the same, ignoring trailing slashes.
   *
   * @param path1 The first path
   * @param path2 The second path
   * @returns True if the paths are the same, ignoring trailing slashes
   */
  static isSamePath(path1: string, path2: string): boolean {
    if (path1.endsWith("/")) {
      path1 = path1.substring(0, path1.length - 1);
    }
    if (path2.endsWith("/")) {
      path2 = path2.substring(0, path2.length - 1);
    }
    return path1 == path2;
  }
}
