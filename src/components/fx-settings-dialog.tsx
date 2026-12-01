import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_FX_RATES,
  type FxRates,
} from "@/lib/storage";

type FxSettingsDialogProps = {
  open: boolean;
  rates: FxRates;
  onOpenChange: (open: boolean) => void;
  onSave: (rates: FxRates) => void;
};

function normalizeRateInput(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (!/^\d+(\.\d{1,4})?$/.test(trimmed)) {
    return null;
  }

  const next = Number(trimmed);
  if (!Number.isFinite(next) || next <= 0) {
    return null;
  }

  return next;
}

export function FxSettingsDialog({
  open,
  rates,
  onOpenChange,
  onSave,
}: FxSettingsDialogProps) {
  const [usd, setUsd] = useState(String(rates.USD_TO_CNY));
  const [hkd, setHkd] = useState(String(rates.HKD_TO_CNY));

  useEffect(() => {
    if (open) {
      setUsd(String(rates.USD_TO_CNY));
      setHkd(String(rates.HKD_TO_CNY));
    }
  }, [open, rates]);

  const parsedUsd = useMemo(() => normalizeRateInput(usd), [usd]);
  const parsedHkd = useMemo(() => normalizeRateInput(hkd), [hkd]);
  const canSave = parsedUsd !== null && parsedHkd !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>汇率设置</DialogTitle>
          <DialogDescription>
            手动维护折算汇率。保存后首页总资产与今日变动会立即按最新汇率重算，并保存在本机。
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6 space-y-4">
          <div className="rounded-[1.5rem] border border-border bg-muted/25 p-4">
            <p className="text-sm text-muted-foreground">USD to RMB</p>
            <div className="mt-3 flex items-center gap-3">
              <Input
                inputMode="decimal"
                value={usd}
                onChange={(event) => setUsd(event.target.value)}
                className="h-16 text-2xl font-semibold"
              />
              <span className="text-sm text-muted-foreground">USD</span>
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-border bg-muted/25 p-4">
            <p className="text-sm text-muted-foreground">HKD to RMB</p>
            <div className="mt-3 flex items-center gap-3">
              <Input
                inputMode="decimal"
                value={hkd}
                onChange={(event) => setHkd(event.target.value)}
                className="h-16 text-2xl font-semibold"
              />
              <span className="text-sm text-muted-foreground">HKD</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setUsd(String(DEFAULT_FX_RATES.USD_TO_CNY));
                setHkd(String(DEFAULT_FX_RATES.HKD_TO_CNY));
              }}
            >
              恢复默认
            </Button>
            <Button
              size="lg"
              disabled={!canSave}
              onClick={() => {
                if (!canSave) {
                  return;
                }

                onSave({
                  USD_TO_CNY: parsedUsd,
                  HKD_TO_CNY: parsedHkd,
                });
                onOpenChange(false);
              }}
            >
              保存
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
