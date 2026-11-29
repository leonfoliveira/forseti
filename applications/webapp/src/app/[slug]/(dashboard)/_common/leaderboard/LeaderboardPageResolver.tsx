import clsx from "clsx";
import {
  ArrowDown01Icon,
  AwardIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  TrophyIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ProblemLetterBadge } from "@/app/_lib/component/display/badge/ProblemLetterBadge";
import { ProblemStatusBadge } from "@/app/_lib/component/display/badge/ProblemStatusBadge";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Button } from "@/app/_lib/component/shadcn/button";
import { ButtonGroup } from "@/app/_lib/component/shadcn/button-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/app/_lib/component/shadcn/dialog";
import { Kbd } from "@/app/_lib/component/shadcn/kbd";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_lib/component/shadcn/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";
import { MemberType } from "@/domain/enumerate/MemberType";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";

type Props = {
  problems: ProblemResponseDTO[];
  leaderboard: LeaderboardResponseDTO;
  frozenLeaderboard: LeaderboardResponseDTO;
  onClose: () => void;
};

type Operation = {
  type: "select" | "reveal";
  memberId: string;
};

export const LeaderboardPageResolver = ({
  problems,
  leaderboard,
  frozenLeaderboard,
  onClose,
}: Props) => {
  const [currentOperationIndex, setCurrentOperationIndex] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());

  const operations = useMemo<Operation[]>(() => {
    const result: Operation[] = [];
    frozenLeaderboard.rows.toReversed().forEach((row, idx) => {
      if (idx > 0) {
        result.push({ type: "select", memberId: row.memberId });
      }
      result.push({ type: "reveal", memberId: row.memberId });
    });
    return result;
  }, [frozenLeaderboard.rows]);

  const { currentRows, selectedMemberId, seenMemberIds } = useMemo(() => {
    let rows = [...frozenLeaderboard.rows];
    let selectedMemberId = rows[rows.length - 1]?.memberId;
    const seenMemberIds = new Set<string>();

    function reveal(memberId: string) {
      const currentRowIndex = rows.findIndex(
        (row) => row.memberId === memberId,
      );
      const updatedRow = leaderboard.rows.find(
        (row) => row.memberId === memberId,
      );
      if (currentRowIndex === -1 || !updatedRow) {
        return;
      }

      rows[currentRowIndex] = updatedRow;
      rows = LeaderboardUtil.toSorted({
        ...frozenLeaderboard,
        rows,
      }).rows;

      seenMemberIds.add(memberId);
    }

    for (let i = 0; i < currentOperationIndex && i < operations.length; i++) {
      const operation = operations[i];
      if (operation.type === "select") {
        selectedMemberId = operation.memberId;
      } else if (operation.type === "reveal") {
        reveal(operation.memberId);
      }
    }

    return {
      currentRows: rows,
      selectedMemberId,
      seenMemberIds,
    };
  }, [currentOperationIndex, frozenLeaderboard, leaderboard, operations]);

  const canGoUp = currentOperationIndex < operations.length;
  const canGoDown = currentOperationIndex > 0;

  function handleUp() {
    if (!canGoUp) {
      return;
    }
    setCurrentOperationIndex((index) => index + 1);
  }

  function handleDown() {
    if (!canGoDown) {
      return;
    }
    setCurrentOperationIndex((index) => index - 1);
  }

  const scrollSelectedRowIntoView = useCallback(() => {
    if (!selectedMemberId) {
      return;
    }

    const container = scrollContainerRef.current;
    const selectedRow = rowRefs.current.get(selectedMemberId);
    if (!container || !selectedRow) {
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const rowRect = selectedRow.getBoundingClientRect();
    const targetScrollTop =
      container.scrollTop +
      rowRect.top -
      containerRect.top -
      (container.clientHeight - rowRect.height) / 2;
    const maxScrollTop = container.scrollHeight - container.clientHeight;

    container.scrollTo({
      top: Math.max(0, Math.min(targetScrollTop, maxScrollTop)),
      behavior: "smooth",
    });
  }, [selectedMemberId]);

  useEffect(() => {
    const frame = requestAnimationFrame(scrollSelectedRowIntoView);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [scrollSelectedRowIntoView]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        handleUp();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        handleDown();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleUp, handleDown]);

  function getMedal(rank: number) {
    if (rank > 12) {
      return rank;
    }

    const color = [
      "text-yellow-400 fill-yellow-400",
      "text-gray-300 fill-gray-300",
      "text-yellow-600 fill-yellow-600",
    ][Math.floor((rank - 1) / 4)];

    return (
      <>
        <AwardIcon
          className={clsx("fill-foreground inline h-5", color)}
          strokeWidth={3}
        />
        {rank}
      </>
    );
  }

  const rows = currentRows.filter(
    (row) => row.memberType === MemberType.CONTESTANT,
  );
  const ranks: Record<string, number> = {};
  let currentRank = 1;
  for (let i = 0; i < rows.length; i++) {
    ranks[rows[i].memberId] = currentRank;
    currentRank++;
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        className="flex h-full w-full max-w-[1920px]! flex-col"
        onOpenAutoFocus={(event) => event.preventDefault()}
        data-testid="revealer-dialog"
      >
        <DialogHeader>
          <div className="flex w-full items-center justify-center gap-2">
            <TrophyIcon className="mr-2" />
            <DialogTitle>
              <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPageResolver.finalStandings" />
            </DialogTitle>
            <TrophyIcon className="ml-2" />
          </div>
        </DialogHeader>

        <motion.div
          ref={scrollContainerRef}
          layoutScroll
          className="no-scrollbar mt-3 min-h-0 w-full flex-1 overflow-y-auto px-4"
        >
          <Table data-testid="revealer-table" className="border-b">
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead>
                  <ArrowDown01Icon size={16} />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.headerContestant" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.headerScore" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.headerPenalty" />
                </TableHead>
                {problems.map((problem) => (
                  <TableHead key={problem.id} className="text-center">
                    <ProblemLetterBadge problem={problem} />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <motion.tr
                  key={row.memberId}
                  layout="position"
                  initial={false}
                  transition={{
                    layout: {
                      type: "spring",
                      stiffness: 500,
                      damping: 45,
                    },
                  }}
                  ref={(element) => {
                    if (element) {
                      rowRefs.current.set(row.memberId, element);
                    } else {
                      rowRefs.current.delete(row.memberId);
                    }
                  }}
                  onLayoutAnimationComplete={() => {
                    if (row.memberId === selectedMemberId) {
                      scrollSelectedRowIntoView();
                    }
                  }}
                  className={clsx(
                    "hover:bg-muted/50 border-b transition-colors",
                    selectedMemberId === row.memberId &&
                      !seenMemberIds.has(row.memberId) &&
                      "bg-yellow-100 dark:bg-yellow-800",
                    seenMemberIds.has(row.memberId) &&
                      "bg-green-100 dark:bg-green-800",
                  )}
                  data-testid="revealer-member-row"
                >
                  <TableCell data-testid="revealer-member-rank">
                    {ranks[row.memberId] !== undefined &&
                      getMedal(ranks[row.memberId])}
                  </TableCell>
                  <TableCell data-testid="revealer-member-name">
                    {row.memberName}
                  </TableCell>
                  <TableCell data-testid="revealer-member-score">
                    {row.score}
                  </TableCell>
                  <TableCell data-testid="revealer-member-penalty">
                    {row.penalty}
                  </TableCell>
                  {row.cells.map((cell) => (
                    <TableCell
                      key={cell.problemId}
                      className="text-center"
                      data-testid="revealer-member-problem"
                    >
                      <ProblemStatusBadge
                        isAccepted={cell.isAccepted}
                        acceptedAt={cell.acceptedAt}
                        wrongSubmissions={cell.wrongSubmissions}
                        judgingSubmissions={cell.judgingSubmissions}
                      />
                    </TableCell>
                  ))}
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        </motion.div>

        <div className="absolute right-5 bottom-5">
          <ButtonGroup orientation="vertical" className="h-fit">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleUp}
                  disabled={!canGoUp}
                  data-testid="next-button"
                >
                  <ChevronUpIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPageResolver.next" />
                <Kbd className="ml-1">↑</Kbd>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleDown}
                  disabled={!canGoDown}
                  data-testid="previous-button"
                >
                  <ChevronDownIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPageResolver.previous" />
                <Kbd className="ml-1">↓</Kbd>
              </TooltipContent>
            </Tooltip>
          </ButtonGroup>
        </div>
      </DialogContent>
    </Dialog>
  );
};
