import type { ParseKeys } from "i18next";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/app/_lib/component/shadcn/collapsible";

/**
 * The collapsed part of the settings help: file formats and examples.
 */
export function HelpDetails({
  summaryId,
  children,
}: {
  summaryId: ParseKeys;
  children: ReactNode;
}) {
  return (
    <Collapsible className="w-full min-w-0" data-testid="settings-help-details">
      <CollapsibleTrigger
        className="group hover:text-foreground flex cursor-pointer items-center gap-1 font-bold"
        data-testid="settings-help-details-trigger"
      >
        <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]:rotate-90" />
        <FormattedMessage id={summaryId} />
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 flex flex-col gap-3">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * An example file of the settings help, with its lines and tab indentation.
 */
export function HelpExample({ label, id }: { label: string; id: ParseKeys }) {
  return (
    <div className="w-full min-w-0">
      <p className="font-mono font-medium">{label}</p>
      <pre
        className="bg-card text-muted-foreground mt-1 overflow-x-auto rounded-md border p-2 font-mono whitespace-pre tab-4"
        data-testid="settings-help-example"
      >
        <FormattedMessage id={id} />
      </pre>
    </div>
  );
}
