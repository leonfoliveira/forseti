def _to_int_or_none(value):
    """Parse a value to int or return None if it is not possible"""

    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _to_float_or_none(value):
    """Parse a value to float or return None if it is not possible"""

    try:
        return float(value)
    except (TypeError, ValueError):
        return None
