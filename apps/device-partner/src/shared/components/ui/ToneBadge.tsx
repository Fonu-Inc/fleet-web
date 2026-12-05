import type { VariantProps } from "class-variance-authority";
import type * as React from "react";
import type { Tone } from "@/shared/utils/tone";
import { cva } from "class-variance-authority";
import {
  Children, isValidElement,
} from "react";
import { cn } from "@/lib/utils";
import {
  TONE_CLASSES, toneFor,
} from "@/shared/utils/tone";

/**
 * The design app's Badge. It differs from the shared shadcn Badge (`rounded-full px-2.5`, and it
 * picks a tone from its own text), so it lives here rather than restyling main and admin.
 * Rendered as a `span` (the design uses a `div`) so it can sit inside a `<p>`; it is `inline-flex`
 * either way.
 */
const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive: "border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline: "text-foreground border-border",
        success: "border-transparent bg-success text-success-foreground shadow-sm",
        warning: "border-transparent bg-warning text-warning-foreground shadow-sm",
        info: "border-transparent bg-info text-info-foreground shadow-sm",
        muted: "border-transparent bg-muted text-muted-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function textOf(node: React.ReactNode): string {
  let s = "";
  Children.forEach(
    node,
    (child) => {
      if (typeof child === "string" || typeof child === "number")
        s += ` ${child}`;
      else if (isValidElement<{ children?: React.ReactNode }>(child))
        s += ` ${textOf(child.props.children)}`;
    },
  );
  return s;
}

type ToneBadgeProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants> & {
  /** Force a tone, or `false` for none. Omitted: picked from the badge's text. */
  tone?: Tone | false;
};

export function ToneBadge({
  className, variant, tone, children, ...props
}: ToneBadgeProps) {
  const resolved = tone === false ? null : tone ?? toneFor(textOf(children));
  return (
    <span
      className={resolved
        ? cn(
            badgeVariants({ variant: "outline" }),
            className,
            TONE_CLASSES[resolved],
          )
        : cn(
            badgeVariants({ variant }),
            className,
          )}
      {...props}
    >
      {children}
    </span>
  );
}
