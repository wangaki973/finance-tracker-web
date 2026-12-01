import { Card } from "@/components/ui/card";
import type { AccountV3 } from "@/domain/finance/types";
import { cn, formatPlainNumber } from "@/lib/utils";

type AccountCardProps = {
  account: AccountV3;
  onEditName?: (account: AccountV3) => void;
  onEditAmount?: (account: AccountV3) => void;
};

export function AccountCard({ account, onEditName, onEditAmount }: AccountCardProps) {
  return (
    <Card className="surface-item group h-full rounded-[1rem] border p-2.5 shadow-none transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-1.5">
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={() => onEditName?.(account)}
        >
          <h3 className="min-w-0 break-words text-[13px] font-medium leading-[1.2] text-foreground/68">
            {account.name}
          </h3>
        </button>
        <button
          type="button"
          className="shrink-0"
          onClick={() => onEditAmount?.(account)}
        >
          <p
            className={cn(
              "min-w-[4.5rem] shrink-0 text-right text-sm font-semibold tracking-tight text-foreground tabular-nums",
            )}
          >
            {formatPlainNumber(account.balance)}
          </p>
        </button>
      </div>
    </Card>
  );
}
