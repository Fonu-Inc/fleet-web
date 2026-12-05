import type { ReactNode } from "react";

/**
 * The design app's in-page heading: large `h1` + description, actions on the right.
 * The header carries no title in this portal, so every page renders one of these.
 */
export function PageTitle({
  title, description, actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div
      className={`mb-6 flex min-w-0 flex-col gap-4 text-left lg:flex-row lg:justify-between ${actions ? "lg:items-start" : "lg:items-center"}`}
      data-page-header
    >
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">{title}</h1>
        {description && <p className="mt-1.5 text-sm sm:text-base text-muted-foreground">{description}</p>}
      </div>
      {actions && (
        <div
          className="min-w-0 shrink-0 empty:hidden lg:max-w-[50%]"
          data-page-actions
        >
          {actions}
        </div>
      )}
    </div>
  );
}
