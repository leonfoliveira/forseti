const DIGIT_0 = 0x30;
const DIGIT_9 = 0x39;
const TILDE = 0x7e;
const DOT = 0x2e;

const encoder = new TextEncoder();

/**
 * File name ordering of `ls -v` and `sort -V`, the order in which the
 * autojudge runs test cases (autojudge/application/helper/version_sort.py).
 *
 * A port of gnulib's `filevercmp` (GNU coreutils), followed by the byte
 * comparison `ls -v` falls back to, so that equal versions such as `1` and
 * `01` still have a fixed order. Names are compared as their UTF-8 bytes,
 * like the C code does.
 */
export class VersionSort {
  /**
   * Compare two file names as `ls -v` does.
   *
   * @returns -1, 0 or 1, as `a` comes before, with or after `b`.
   */
  static compare(a: string, b: string): number {
    const aBytes = encoder.encode(a);
    const bBytes = encoder.encode(b);
    const result = Math.sign(VersionSort.filevercmp(aBytes, bBytes));
    if (result) {
      return result;
    }
    return VersionSort.compareBytes(aBytes, bBytes);
  }

  private static isDigit(c: number): boolean {
    return c >= DIGIT_0 && c <= DIGIT_9;
  }

  private static isAlpha(c: number): boolean {
    return (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a);
  }

  private static compareBytes(a: Uint8Array, b: Uint8Array): number {
    const length = Math.min(a.length, b.length);
    for (let i = 0; i < length; i++) {
      if (a[i] !== b[i]) {
        return Math.sign(a[i] - b[i]);
      }
    }
    return Math.sign(a.length - b.length);
  }

  private static equals(a: Uint8Array, text: string): boolean {
    return VersionSort.compareBytes(a, encoder.encode(text)) === 0;
  }

  /**
   * The length of `s` without its longest `(\.[A-Za-z~][A-Za-z0-9~]*)*$`
   * suffix.
   */
  private static prefixLength(s: Uint8Array): number {
    const n = s.length;
    let prefixLength = 0;
    let i = 0;
    while (i < n) {
      i += 1;
      prefixLength = i;
      while (
        i + 1 < n &&
        s[i] === DOT &&
        (VersionSort.isAlpha(s[i + 1]) || s[i + 1] === TILDE)
      ) {
        i += 2;
        while (
          i < n &&
          (VersionSort.isAlpha(s[i]) ||
            VersionSort.isDigit(s[i]) ||
            s[i] === TILDE)
        ) {
          i += 1;
        }
      }
    }
    return prefixLength;
  }

  /** The weight of the byte at `pos`: `~` < end < digit < letters < others. */
  private static order(s: Uint8Array, pos: number, length: number): number {
    if (pos === length) {
      return -1;
    }
    const c = s[pos];
    if (VersionSort.isDigit(c)) {
      return 0;
    }
    if (VersionSort.isAlpha(c)) {
      return c;
    }
    if (c === TILDE) {
      return -2;
    }
    return c + 256;
  }

  /** Compare two versions the way dpkg does (Debian Policy, `Version` field). */
  private static verrevcmp(
    s1: Uint8Array,
    s1Len: number,
    s2: Uint8Array,
    s2Len: number,
  ): number {
    let s1Pos = 0;
    let s2Pos = 0;
    while (s1Pos < s1Len || s2Pos < s2Len) {
      let firstDiff = 0;
      while (
        (s1Pos < s1Len && !VersionSort.isDigit(s1[s1Pos])) ||
        (s2Pos < s2Len && !VersionSort.isDigit(s2[s2Pos]))
      ) {
        const s1C = VersionSort.order(s1, s1Pos, s1Len);
        const s2C = VersionSort.order(s2, s2Pos, s2Len);
        if (s1C !== s2C) {
          return s1C - s2C;
        }
        s1Pos += 1;
        s2Pos += 1;
      }
      while (s1Pos < s1Len && s1[s1Pos] === DIGIT_0) {
        s1Pos += 1;
      }
      while (s2Pos < s2Len && s2[s2Pos] === DIGIT_0) {
        s2Pos += 1;
      }
      while (
        s1Pos < s1Len &&
        s2Pos < s2Len &&
        VersionSort.isDigit(s1[s1Pos]) &&
        VersionSort.isDigit(s2[s2Pos])
      ) {
        if (!firstDiff) {
          firstDiff = s1[s1Pos] - s2[s2Pos];
        }
        s1Pos += 1;
        s2Pos += 1;
      }
      if (s1Pos < s1Len && VersionSort.isDigit(s1[s1Pos])) {
        return 1;
      }
      if (s2Pos < s2Len && VersionSort.isDigit(s2[s2Pos])) {
        return -1;
      }
      if (firstDiff) {
        return firstDiff;
      }
    }
    return 0;
  }

  private static filevercmp(a: Uint8Array, b: Uint8Array): number {
    if (a.length === 0) {
      return b.length === 0 ? 0 : -1;
    }
    if (b.length === 0) {
      return 1;
    }

    // "." sorts first, then "..", then other names with a leading ".", then
    // the rest.
    if (a[0] === DOT) {
      if (b[0] !== DOT) {
        return -1;
      }
      if (VersionSort.equals(a, ".")) {
        return VersionSort.equals(b, ".") ? 0 : -1;
      }
      if (VersionSort.equals(b, ".")) {
        return 1;
      }
      if (VersionSort.equals(a, "..")) {
        return VersionSort.equals(b, "..") ? 0 : -1;
      }
      if (VersionSort.equals(b, "..")) {
        return 1;
      }
    } else if (b[0] === DOT) {
      return 1;
    }

    const aPrefixLength = VersionSort.prefixLength(a);
    const bPrefixLength = VersionSort.prefixLength(b);
    const onePassOnly =
      aPrefixLength === a.length && bPrefixLength === b.length;
    const result = VersionSort.verrevcmp(a, aPrefixLength, b, bPrefixLength);
    if (result || onePassOnly) {
      return result;
    }
    return VersionSort.verrevcmp(a, a.length, b, b.length);
  }
}
