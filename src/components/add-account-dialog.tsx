import { useEffect, useMemo, useState } from "react";
import { Minus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { AccountV3 } from "@/domain/finance/types";
import { formatPlainNumber } from "@/lib/utils";

type AddAccountDialogProps = {
  open: boolean;
  categoryTitle: string;
  currencyLabel: string;
  accounts: AccountV3[];
  onOpenChange: (open: boolean) => void;
  onSave: (payload: { name: string; balance: number }) => void;
  onDelete: (account: AccountV3) => void;
};

function parseBalance(value: string) {
  const trimmed = value.trim().replace(/\s+/g, "");
  if (!trimmed) {
    return 0;
  }

  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const amount = Number(trimmed);
  return Number.isFinite(amount) ? amount : null;
}

export function AddAccountDialog({
  open,
  categoryTitle,
  currencyLabel,
  accounts,
  onOpenChange,
  onSave,
  onDelete,
}: AddAccountDialogProps) {
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");

  useEffect(() => {
    if (open) {
      setName("");
      setBalance("");
    }
  }, [open]);

  const parsedBalance = useMemo(() => parseBalance(balance), [balance]);
  const trimmedName = name.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>管理账户</DialogTitle>
          <DialogDescription>
            当前分类“{categoryTitle}”。可以新增账户，也可以删除现有账户。金额使用 {currencyLabel}。
          </DialogDescription>
        </DialogHeader>
        <div className="mt-6 space-y-4">
          <div className="space-y-3">
            <p className="text-sm font-medium text-foreground/80">新增账户</p>
            <Input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="账户名称，例如：交通银行"
              className="h-14 text-lg"
            />
            <Input
              value={balance}
              onChange={(event) => setBalance(event.target.value)}
              inputMode="decimal"
              placeholder="初始金额，例如：1000 或 -500"
              className="h-14 text-lg"
            />
            <Button
              className="w-full"
              size="lg"
              disabled={!trimmedName || parsedBalance === null}
              onClick={() => {
                if (!trimmedName || parsedBalance === null) {
                  return;
                }
                onSave({ name: trimmedName, balance: parsedBalance });
                setName("");
                setBalance("");
              }}
            >
              添加账户
            </Button>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-foreground/80">删除账户</p>
            <div className="space-y-2">
              {accounts.length ? (
                accounts.map((account) => (
                  <div
                    key={account.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-muted/25 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm text-foreground/85">{account.name}</p>
                      <p className="text-xs text-muted-foreground">{formatPlainNumber(account.balance)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(account)}
                      className="rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
                      aria-label={`删除${account.name}`}
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">当前还没有账户可删除。</p>
              )}
            </div>
          </div>

          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            完成
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
