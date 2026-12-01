import { Cloud, GitMerge, HardDrive, PauseCircle } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { FinanceStateV3 } from "@/domain/finance/types";
import { presentConflict } from "@/features/conflicts/conflict-presenter";
import { formatCurrency } from "@/lib/utils";

export type ConflictDecision = "merge" | "keep-local" | "keep-cloud" | "defer";

type ConflictDialogProps = {
  open: boolean;
  local: FinanceStateV3;
  cloud: FinanceStateV3;
  deviceId?: string;
  now?: () => string;
  confirmReplace?: (message: string) => boolean;
  onDecision: (
    decision: ConflictDecision,
    merged: FinanceStateV3 | null,
  ) => Promise<void> | void;
  onOpenChange: (open: boolean) => void;
};

function formatTime(value: string) {
  return new Date(value).toLocaleString("zh-CN");
}

export function ConflictDialog({
  open,
  local,
  cloud,
  deviceId = local.updatedBy,
  now = () => new Date().toISOString(),
  confirmReplace = (message) => window.confirm(message),
  onDecision,
  onOpenChange,
}: ConflictDialogProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const presented = useMemo(
    () => presentConflict(local, cloud, { now: now(), deviceId }),
    [cloud, deviceId, local, now],
  );

  async function decide(decision: ConflictDecision) {
    if (
      decision === "keep-local" &&
      !confirmReplace("这会用本机数据替换云端数据。系统会先备份两边，确定继续吗？")
    ) {
      return;
    }
    if (
      decision === "keep-cloud" &&
      !confirmReplace("这会用云端数据替换本机数据。系统会先备份两边，确定继续吗？")
    ) {
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      await onDecision(decision, decision === "merge" ? presented.merged : null);
      if (decision !== "defer") setMessage("处理成功。" );
    } catch {
      setMessage("处理失败，两边原数据都已保留。" );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>本机与云端数据不同</DialogTitle>
          <DialogDescription>
            系统不会自动覆盖。请比较两边，再决定如何处理。
          </DialogDescription>
        </DialogHeader>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <section className="rounded-xl border border-border p-3">
            <HardDrive className="h-5 w-5" />
            <strong className="mt-2 block">本机版本</strong>
            <span className="block text-xs text-muted-foreground">
              {formatTime(presented.diff.local.updatedAt)}
            </span>
            <span className="mt-2 block text-sm">
              {presented.diff.local.accountCount} 个账户 · {presented.diff.local.transactionCount} 条流水
            </span>
            <span className="block text-sm">{formatCurrency(presented.diff.local.totalAssets)}</span>
          </section>
          <section className="rounded-xl border border-border p-3">
            <Cloud className="h-5 w-5" />
            <strong className="mt-2 block">云端版本</strong>
            <span className="block text-xs text-muted-foreground">
              {formatTime(presented.diff.cloud.updatedAt)}
            </span>
            <span className="mt-2 block text-sm">
              {presented.diff.cloud.accountCount} 个账户 · {presented.diff.cloud.transactionCount} 条流水
            </span>
            <span className="block text-sm">{formatCurrency(presented.diff.cloud.totalAssets)}</span>
          </section>
        </div>

        <p className="mt-4 rounded-xl bg-muted/30 p-3 text-sm text-muted-foreground">
          合并后将保留 {presented.activeMergedAccounts} 个账户和 {presented.mergedTransactions} 条流水；
          其中 {presented.diff.changedActiveAccountIds.length} 个当前账户存在差异
          {presented.diff.changedDeletedAccountIds.length > 0
            ? `；另有 ${presented.diff.changedDeletedAccountIds.length} 条删除记录存在差异。`
            : "。"}
        </p>

        <div className="mt-4 space-y-2">
          <Button className="w-full" disabled={busy} onClick={() => void decide("merge")}>
            <GitMerge />
            合并两边
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={busy} onClick={() => void decide("keep-local")}>
              保留本机并覆盖云端
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => void decide("keep-cloud")}>
              使用云端并替换本机
            </Button>
          </div>
          <Button variant="ghost" className="w-full" disabled={busy} onClick={() => void decide("defer")}>
            <PauseCircle />
            暂不处理
          </Button>
        </div>
        {message ? <p className="mt-3 text-sm text-muted-foreground">{message}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
