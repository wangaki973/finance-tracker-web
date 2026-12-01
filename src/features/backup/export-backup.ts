import type { FinanceStateV3 } from "@/domain/finance/types";

export function serializeFinanceBackup(state: FinanceStateV3, exportedAt: string) {
  return JSON.stringify(
    {
      format: "finance-tracker-backup",
      formatVersion: 1,
      exportedAt,
      state,
    },
    null,
    2,
  );
}

export function downloadFinanceBackup(state: FinanceStateV3, exportedAt: string) {
  const content = serializeFinanceBackup(state, exportedAt);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `我的钱包备份-${exportedAt.slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
