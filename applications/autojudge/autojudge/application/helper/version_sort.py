"""File name ordering of `ls -v` and `sort -V`.

A port of gnulib's `filevercmp` (GNU coreutils), followed by the byte comparison
`ls -v` falls back to, so that equal versions such as `1` and `01` still have a
fixed order. Names are compared as their UTF-8 bytes, like the C code does.
"""

import functools


def _is_digit(c: int) -> bool:
    return 0x30 <= c <= 0x39


def _is_alpha(c: int) -> bool:
    return 0x41 <= c <= 0x5A or 0x61 <= c <= 0x7A


_TILDE = 0x7E
_DOT = 0x2E


def _prefix_length(s: bytes) -> int:
    """The length of `s` without its longest `(\\.[A-Za-z~][A-Za-z0-9~]*)*$` suffix."""

    n = len(s)
    prefix_length = 0
    i = 0
    while i < n:
        i += 1
        prefix_length = i
        while (
            i + 1 < n and s[i] == _DOT and (_is_alpha(s[i + 1]) or s[i + 1] == _TILDE)
        ):
            i += 2
            while i < n and (_is_alpha(s[i]) or _is_digit(s[i]) or s[i] == _TILDE):
                i += 1
    return prefix_length


def _order(s: bytes, pos: int, length: int) -> int:
    """The weight of the byte at `pos`: `~` < end < digit < letters < others."""

    if pos == length:
        return -1
    c = s[pos]
    if _is_digit(c):
        return 0
    if _is_alpha(c):
        return c
    if c == _TILDE:
        return -2
    return c + 256


def _verrevcmp(s1: bytes, s1_len: int, s2: bytes, s2_len: int) -> int:
    """Compare two versions the way dpkg does (Debian Policy, `Version` field)."""

    s1_pos = 0
    s2_pos = 0
    while s1_pos < s1_len or s2_pos < s2_len:
        first_diff = 0
        while (s1_pos < s1_len and not _is_digit(s1[s1_pos])) or (
            s2_pos < s2_len and not _is_digit(s2[s2_pos])
        ):
            s1_c = _order(s1, s1_pos, s1_len)
            s2_c = _order(s2, s2_pos, s2_len)
            if s1_c != s2_c:
                return s1_c - s2_c
            s1_pos += 1
            s2_pos += 1
        while s1_pos < s1_len and s1[s1_pos] == 0x30:
            s1_pos += 1
        while s2_pos < s2_len and s2[s2_pos] == 0x30:
            s2_pos += 1
        while (
            s1_pos < s1_len
            and s2_pos < s2_len
            and _is_digit(s1[s1_pos])
            and _is_digit(s2[s2_pos])
        ):
            if not first_diff:
                first_diff = s1[s1_pos] - s2[s2_pos]
            s1_pos += 1
            s2_pos += 1
        if s1_pos < s1_len and _is_digit(s1[s1_pos]):
            return 1
        if s2_pos < s2_len and _is_digit(s2[s2_pos]):
            return -1
        if first_diff:
            return first_diff
    return 0


def _sign(value: int) -> int:
    return (value > 0) - (value < 0)


def _filevercmp(a: bytes, b: bytes) -> int:
    if not a:
        return -int(bool(b))
    if not b:
        return 1

    # "." sorts first, then "..", then other names with a leading ".", then the rest.
    if a[0] == _DOT:
        if b[0] != _DOT:
            return -1
        if a == b".":
            return -int(b != b".")
        if b == b".":
            return 1
        if a == b"..":
            return -int(b != b"..")
        if b == b"..":
            return 1
    elif b[0] == _DOT:
        return 1

    a_prefix_length = _prefix_length(a)
    b_prefix_length = _prefix_length(b)
    one_pass_only = a_prefix_length == len(a) and b_prefix_length == len(b)
    result = _verrevcmp(a, a_prefix_length, b, b_prefix_length)
    if result or one_pass_only:
        return result
    return _verrevcmp(a, len(a), b, len(b))


def filevercmp(a: str, b: str) -> int:
    """Compare two file names as `ls -v` does: negative, zero or positive."""

    a_bytes = a.encode("utf-8")
    b_bytes = b.encode("utf-8")
    result = _sign(_filevercmp(a_bytes, b_bytes))
    if result:
        return result
    return (a_bytes > b_bytes) - (a_bytes < b_bytes)


version_sort_key = functools.cmp_to_key(filevercmp)
