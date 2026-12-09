from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class IsolateMeta:
    """The metadata file Isolate writes about a run."""

    class Status:
        RE = "RE"
        SG = "SG"
        TO = "TO"
        XX = "XX"

    exit_code: Optional[int]
    max_rss: Optional[int]
    status: Optional[str]
    time: Optional[float]
    time_wall: Optional[float]
    cg_mem: Optional[int] = None
    cg_oom_killed: bool = False
