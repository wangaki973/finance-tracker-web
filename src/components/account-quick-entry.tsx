import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { AccountV3 } from "@/domain/finance/types";
import { cn } from "@/lib/utils";
import { formatCurrency, formatSignedCurrency } from "@/lib/utils";

type AccountQuickEntryProps = {
  account: AccountV3 | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (amount: number) => void;
};

type EntryMode = "delta" | "balance";

function parseAmountInput(value: string) {
  const trimmed = value.trim().replace(/\s+/g, "");
  if (!trimmed) {
    return null;
  }

  const normalized =
    trimmed.startsWith("+") || trimmed.startsWith("-") ? trimmed : `+${trimmed}`;

  if (!/^[+-]\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount === 0) {
    return null;
  }

  return amount;
}

function parseBalanceInput(value: string) {
  const trimmed = value.trim().replace(/\s+/g, "");
  if (!trimmed) {
    return null;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const amount = Number(trimmed);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export function AccountQuickEntry({
  account,
  open,
  onOpenChange,
  onConfirm,
}: AccountQuickEntryProps) {
  const [mode, setMode] = useState<EntryMode>("delta");
  const [deltaValue, setDeltaValue] = useState("");
  const [balanceValue, setBalanceValue] = useState("");

  useEffect(() => {
    if (open) {
      setMode("delta");
      setDeltaValue("");
      setBalanceValue(account ? String(account.balance) : "");
    }
  }, [open, account?.id]);

  const parsedDeltaAmount = useMemo(() => parseAmountInput(deltaValue), [deltaValue]);
  const parsedTargetBalance = useMemo(() => parseBalanceInput(balanceValue), [balanceValue]);
  const parsedAmount = useMemo(() => {
    if (!account) {
      return null;
    }

    if (mode === "delta") {
      return parsedDeltaAmount;
    }

    if (parsedTargetBalance === null) {
      return null;
    }

    const difference = Number((parsedTargetBalance - account.balance).toFixed(2));
    return difference === 0 ? null : difference;
  }, [account, mode, parsedDeltaAmount, parsedTargetBalance]);
  const previewBalance =
    mode === "delta"
      ? account && parsedAmount !== null
        ? account.balance + parsedAmount
        : null
      : parsedTargetBalance;

  const handleConfirm = () => {
    if (parsedAmount === null) {
      return;
    }

    onConfirm(parsedAmount);
    setDeltaValue("");
    setBalanceValue("");
    onOpenChange(false);
  };

  const applySign = (sign: "+" | "-") => {
    const trimmed = deltaValue.trim();
    const unsigned = trimmed.replace(/^[+-]/, "");
    setDeltaValue(unsigned ? `${sign}${unsigned}` : sign);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{account ? account.name : "快捷记账"}</DialogTitle>
          <DialogDescription>
            支持快速加减，也支持直接把余额改成新的数值。确认后会自动同步所有层级总额。
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6 space-y-4">
          <div className="rounded-[1.5rem] border border-border bg-muted/25 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">当前余额</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
              {account ? formatCurrency(account.balance, account.currency) : "--"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-[1.25rem] border border-border bg-muted/25 p-1.5">
            <button
              type="button"
              onClick={() => setMode("delta")}
              className={cn(
                "rounded-[1rem] px-4 py-3 text-sm font-medium transition-colors",
                mode === "delta" ? "bg-card text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              快速加减
            </button>
            <button
              type="button"
              onClick={() => setMode("balance")}
              className={cn(
                "rounded-[1rem] px-4 py-3 text-sm font-medium transition-colors",
                mode === "balance" ? "bg-card text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              直接修改余额
            </button>
          </div>

          <div className="space-y-3">
            {mode === "delta" ? (
              <>
                <label htmlFor="quick-amount" className="text-sm text-muted-foreground">
                  金额变动
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                  className="text-emerald-400"
                    onClick={() => applySign("+")}
                  >
                    + 增加
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                  className="text-rose-400"
                    onClick={() => applySign("-")}
                  >
                    - 减少
                  </Button>
                </div>
                <Input
                  id="quick-amount"
                  inputMode="decimal"
                  autoFocus
                  placeholder="+1000 或 -500"
                  value={deltaValue}
                  onChange={(event) => setDeltaValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleConfirm();
                    }
                  }}
                  className="h-20 text-3xl font-semibold tracking-tight"
                />
                <div className="flex items-center justify-between text-sm">
                  <p className="text-muted-foreground">
                    默认数字视为 <span className="text-emerald-400">+</span>
                  </p>
                  <p className="text-muted-foreground">
                    前缀 <span className="text-rose-400">-</span> 为扣减
                  </p>
                </div>
              </>
            ) : (
              <>
                <label htmlFor="target-balance" className="text-sm text-muted-foreground">
                  新余额
                </label>
                <Input
                  id="target-balance"
                  inputMode="decimal"
                  autoFocus
                  placeholder="例如 2846.50"
                  value={balanceValue}
                  onChange={(event) => setBalanceValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleConfirm();
                    }
                  }}
                  className="h-20 text-3xl font-semibold tracking-tight"
                />
                <p className="text-sm text-muted-foreground">
                  直接输入新的余额，系统会自动计算和当前余额的差值并完成更新。
                </p>
              </>
            )}
          </div>

          <div className="rounded-[1.5rem] border border-dashed border-border bg-muted/25 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                {mode === "delta" ? "本次变动" : "自动计算差值"}
              </span>
              <span className="text-lg font-medium text-foreground">
                {parsedAmount === null
                  ? "待输入"
                  : formatSignedCurrency(parsedAmount, account?.currency)}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">更新后余额</span>
              <span className="text-lg font-medium text-foreground">
                {previewBalance === null || !account
                  ? "--"
                  : formatCurrency(previewBalance, account.currency)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <DialogClose asChild>
              <Button variant="outline" size="lg">
                取消
              </Button>
            </DialogClose>
            <Button size="lg" onClick={handleConfirm} disabled={parsedAmount === null}>
              确认
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
