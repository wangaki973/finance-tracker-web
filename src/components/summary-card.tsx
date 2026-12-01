import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

type SummaryCardProps = {
  label: string;
  value: string;
  hint?: string;
  icon: ReactNode;
};

export function SummaryCard({ label, value, hint, icon }: SummaryCardProps) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="rounded-full bg-white/6 p-2 text-white/80">{icon}</span>
      </div>
      <div className="space-y-1">
        <p className="text-2xl font-semibold tracking-tight text-white">{value}</p>
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      </div>
    </Card>
  );
}
