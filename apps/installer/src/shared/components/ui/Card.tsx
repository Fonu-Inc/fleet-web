import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The design app's Card family. Its classes have drifted from the shared shadcn Card
 * (`rounded-2xl surface-sleek`, `p-6` padding, `font-display` titles), so this portal uses
 * these to match the design exactly without restyling main and admin.
 */
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({
    className, ...props
  }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-2xl surface-sleek text-card-foreground",
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = "Card";

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({
    className, ...props
  }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex flex-col space-y-1.5 p-6 pb-4",
        className,
      )}
      {...props}
    />
  ),
);
CardHeader.displayName = "CardHeader";

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({
    className, ...props
  }, ref) => (
    <h3
      ref={ref}
      className={cn(
        "text-base font-semibold leading-none tracking-tight text-foreground font-display",
        className,
      )}
      {...props}
    />
  ),
);
CardTitle.displayName = "CardTitle";

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({
    className, ...props
  }, ref) => (
    <p
      ref={ref}
      className={cn(
        "text-sm text-muted-foreground",
        className,
      )}
      {...props}
    />
  ),
);
CardDescription.displayName = "CardDescription";

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({
    className, ...props
  }, ref) => (
    <div
      ref={ref}
      className={cn(
        "p-6 pt-0",
        className,
      )}
      {...props}
    />
  ),
);
CardContent.displayName = "CardContent";
