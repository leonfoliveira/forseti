import { LoaderIcon } from "lucide-react";

/**
 * Displays a loading spinner centered on the page.
 */
export function LoadingPage() {
  return (
    <div className="flex h-dvh items-center justify-center">
      <LoaderIcon
        className="text-muted-foreground animate-spin"
        size={32}
        strokeWidth={1.75}
        data-testid="loader"
      />
    </div>
  );
}
