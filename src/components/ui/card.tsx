import * as React from "react";

import { cn } from "@/lib/utils";

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-[1.75rem] border border-border bg-card/90 text-card-foreground shadow-glow backdrop-blur",
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = "Card";

export { Card };
