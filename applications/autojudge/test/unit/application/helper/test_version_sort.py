import pytest

from autojudge.application.helper.version_sort import filevercmp, version_sort_key

# Expected orders were produced by `LC_ALL=C.UTF-8 sort -V` (GNU coreutils 9.7).
REFERENCE_ORDERS = [
    ["001", "01", "1", "2", "10", "a1", "a2", "a10", "b1"],
    ["1.5", "1.9", "1.10", "A", "B", "a", "b"],
    ["x~", "x~1", "x", "x.a", "x1", "x.1"],
    [".h", "2.tar", "2.tar.gz", "10.tar.gz"],
    ["0", "case-9", "case-10", "case_1", "casé"],
]


@pytest.mark.parametrize("expected", REFERENCE_ORDERS)
def test_sorts_like_sort_v(expected):
    assert sorted(reversed(expected), key=version_sort_key) == expected
    assert sorted(sorted(expected), key=version_sort_key) == expected


@pytest.mark.parametrize(
    "a,b,expected",
    [
        ("2", "10", -1),
        ("10", "2", 1),
        ("a", "a", 0),
        ("", "", 0),
        ("", "a", -1),
        ("a", "", 1),
        (".", "..", -1),
        ("..", ".", 1),
        (".", ".", 0),
        ("..", "..", 0),
        ("..", ".a", -1),
        (".a", "..", 1),
        (".a", "a", -1),
        ("a", ".a", 1),
        (".0", ".a9", -1),
        ("12", "21", -1),
        ("123", "129", -1),
        ("01", "1", -1),
        ("1", "01", 1),
    ],
)
def test_compares_pairs(a, b, expected):
    assert filevercmp(a, b) == expected


def test_compares_only_sign():
    assert filevercmp("z", "a") == 1
    assert filevercmp("a", "z") == -1
