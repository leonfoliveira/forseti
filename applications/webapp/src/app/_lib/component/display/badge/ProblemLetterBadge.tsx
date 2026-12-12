import { useTranslation } from "react-i18next";

import { Badge } from "@/app/_lib/component/shadcn/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";
import { ColorUtil } from "@/util/ColorUtil";

type Props = React.ComponentProps<typeof Badge> & {
  problem: {
    color: string;
    letter: string;
    title: string;
  };
};

export function ProblemLetterBadge({ problem, ...props }: Props) {
  const { t } = useTranslation();

  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={t("_lib.component.display.badge.ProblemLetterBadge.label", {
          letter: problem.letter,
          title: problem.title,
        })}
      >
        <Badge
          className="h-6 min-w-6 justify-center rounded-md px-1.5 font-mono text-xs font-bold"
          {...props}
          style={{ backgroundColor: problem.color }}
          data-testid="problem-letter-badge"
        >
          <span
            style={{
              color: ColorUtil.getForegroundColor(problem.color),
            }}
          >
            {problem.letter}
          </span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{problem.title}</TooltipContent>
    </Tooltip>
  );
}
