import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import { BackupPanel } from "@/features/backup/BackupPanel";
import { serializeFinanceBackup } from "@/features/backup/export-backup";

const NOW = "2026-09-17T08:00:00.000Z";

describe("数据备份与恢复", () => {
  it("导出 JSON 可以解析且不包含密码或令牌字段", () => {
    const state = createEmptyFinanceState(NOW, "device-a");
    const json = serializeFinanceBackup(state, NOW);
    const parsed = JSON.parse(json) as { format: string; state: unknown };

    expect(parsed.format).toBe("finance-tracker-backup");
    expect(parsed.state).toEqual(state);
    expect(json).not.toMatch(/password|authToken|accessToken/i);
  });

  it("列出快照，并在二次确认后恢复", async () => {
    const state = createEmptyFinanceState(NOW, "device-a");
    const restore = vi.fn().mockResolvedValue(state);
    const snapshotRepository = {
      list: vi.fn().mockResolvedValue([
        { id: "snapshot-1", createdAt: NOW, reason: "before-download", state },
      ]),
      restore,
    };
    const financeRepository = {
      loadWallet: vi.fn().mockResolvedValue(state),
      loadSyncMeta: vi.fn().mockResolvedValue({
        deviceId: "device-a",
        baseRevision: 4,
        localDirty: false,
        lastSyncedAt: NOW,
      }),
      saveMigratedWallet: vi.fn(),
    };
    const confirm = vi.fn(() => true);
    const onRestored = vi.fn();

    render(
      <BackupPanel
        snapshotRepository={snapshotRepository}
        financeRepository={financeRepository}
        confirmRestore={confirm}
        now={() => NOW}
        onRestored={onRestored}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "数据备份与恢复" }));
    expect(await screen.findByText("下载前自动备份")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "恢复这份备份" }));

    await waitFor(() => expect(restore).toHaveBeenCalledOnce());
    expect(confirm).toHaveBeenCalledOnce();
    expect(onRestored).toHaveBeenCalledOnce();
  });

  it("用户取消二次确认时不恢复", async () => {
    const state = createEmptyFinanceState(NOW, "device-a");
    const restore = vi.fn();
    const snapshotRepository = {
      list: vi.fn().mockResolvedValue([
        { id: "snapshot-1", createdAt: NOW, reason: "before-upload", state },
      ]),
      restore,
    };
    const financeRepository = {
      loadWallet: vi.fn().mockResolvedValue(state),
      loadSyncMeta: vi.fn().mockResolvedValue(null),
      saveMigratedWallet: vi.fn(),
    };

    render(
      <BackupPanel
        snapshotRepository={snapshotRepository}
        financeRepository={financeRepository}
        confirmRestore={() => false}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "数据备份与恢复" }));
    await screen.findByText("上传前自动备份");
    fireEvent.click(screen.getByRole("button", { name: "恢复这份备份" }));
    expect(restore).not.toHaveBeenCalled();
  });
});
