import { DatabaseBackup, Download, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IndexedDbFinanceRepository } from "@/data/local/finance-repository";
import {
  IndexedDbSnapshotRepository,
  type FinanceRestoreRepository,
  type WalletSnapshot,
} from "@/data/local/snapshot-repository";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { downloadFinanceBackup } from "@/features/backup/export-backup";

type SnapshotReader = {
  list(): Promise<WalletSnapshot[]>;
  restore(
    snapshotId: string,
    finances: FinanceRestoreRepository,
    context: { restoredAt: string; deviceId: string; baseRevision: number | null },
  ): Promise<FinanceStateV3>;
};

type FinanceReader = FinanceRestoreRepository & {
  loadWallet(): Promise<FinanceStateV3 | null>;
  loadSyncMeta(): Promise<SyncMeta | null>;
};

type BackupPanelProps = {
  snapshotRepository?: SnapshotReader;
  financeRepository?: FinanceReader;
  confirmRestore?: (message: string) => boolean;
  now?: () => string;
  onRestored?: () => void;
};

const REASON_LABELS: Record<WalletSnapshot["reason"], string> = {
  "before-migration": "迁移前自动备份",
  "before-upload": "上传前自动备份",
  "before-download": "下载前自动备份",
  "before-merge": "合并前自动备份",
  "before-restore": "恢复前自动备份",
};

const defaultSnapshotRepository = new IndexedDbSnapshotRepository();
const defaultFinanceRepository = new IndexedDbFinanceRepository();

export function BackupPanel({
  snapshotRepository = defaultSnapshotRepository,
  financeRepository = defaultFinanceRepository,
  confirmRestore = (message) => window.confirm(message),
  now = () => new Date().toISOString(),
  onRestored = () => window.location.reload(),
}: BackupPanelProps) {
  const [open, setOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<WalletSnapshot[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    setMessage("");
    void snapshotRepository
      .list()
      .then(setSnapshots)
      .catch(() => setMessage("读取本地备份失败，请稍后重试。"));
  }, [open, snapshotRepository]);

  async function handleRestore(snapshot: WalletSnapshot) {
    if (!confirmRestore("恢复后会替换当前本机数据，并标记为待上传。确定继续吗？")) return;
    try {
      const meta = await financeRepository.loadSyncMeta();
      await snapshotRepository.restore(snapshot.id, financeRepository, {
        restoredAt: now(),
        deviceId: meta?.deviceId ?? snapshot.state.updatedBy,
        baseRevision: meta?.baseRevision ?? null,
      });
      setMessage("恢复成功，正在重新载入钱包。" );
      onRestored();
    } catch {
      setMessage("恢复失败，当前数据没有改变。" );
    }
  }

  async function handleExport() {
    try {
      const wallet = await financeRepository.loadWallet();
      if (!wallet) {
        setMessage("当前还没有可导出的新版本地数据。" );
        return;
      }
      const exportedAt = now();
      downloadFinanceBackup(wallet, exportedAt);
      setMessage("JSON 备份已导出。" );
    } catch {
      setMessage("导出失败，请稍后重试。" );
    }
  }

  return (
    <>
      <button type="button" className="settings-button" onClick={() => setOpen(true)}>
        <DatabaseBackup />
        数据备份与恢复
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>数据备份与恢复</DialogTitle>
            <DialogDescription>
              系统在迁移、上传、下载和合并前保留最近 10 份本地备份。
            </DialogDescription>
          </DialogHeader>

          <div className="mt-5 space-y-4">
            <Button type="button" variant="outline" className="w-full" onClick={() => void handleExport()}>
              <Download />
              导出当前 JSON 备份
            </Button>

            <div className="space-y-2">
              {snapshots.length === 0 ? (
                <p className="text-sm text-muted-foreground">暂无自动备份。</p>
              ) : (
                snapshots.map((snapshot) => (
                  <div
                    key={snapshot.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{REASON_LABELS[snapshot.reason]}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(snapshot.createdAt).toLocaleString("zh-CN")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => void handleRestore(snapshot)}
                    >
                      <RotateCcw />
                      恢复这份备份
                    </Button>
                  </div>
                ))
              )}
            </div>

            {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
