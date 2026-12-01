import { afterEach, describe, expect, it } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { deleteFinanceDatabase } from "@/data/local/database";
import { IndexedDbFinanceRepository } from "@/data/local/finance-repository";

const NOW = "2026-09-17T08:00:00.000Z";

afterEach(async () => {
  await deleteFinanceDatabase();
});

describe("IndexedDB 财务仓库", () => {
  it("保存后可以从新仓库实例重新读取", async () => {
    const state = createEmptyFinanceState(NOW, "device-a");
    const first = new IndexedDbFinanceRepository();
    await first.saveWallet(state);

    const reopened = new IndexedDbFinanceRepository();
    await expect(reopened.loadWallet()).resolves.toEqual(state);
  });

  it("钱包不存在时返回 null，不自动写入空白状态", async () => {
    const repository = new IndexedDbFinanceRepository();
    await expect(repository.loadWallet()).resolves.toBeNull();
  });

  it("独立保存同步元数据", async () => {
    const meta: SyncMeta = {
      deviceId: "device-a",
      baseRevision: 3,
      localDirty: true,
      lastSyncedAt: null,
    };
    const repository = new IndexedDbFinanceRepository();
    await repository.saveSyncMeta(meta);

    await expect(repository.loadSyncMeta()).resolves.toEqual(meta);
  });

  it("拒绝非法状态并保留之前的合法钱包", async () => {
    const original = createEmptyFinanceState(NOW, "device-a");
    const repository = new IndexedDbFinanceRepository();
    await repository.saveWallet(original);

    const invalid = { ...original, schemaVersion: 2 } as unknown as FinanceStateV3;
    await expect(repository.saveWallet(invalid)).rejects.toThrow("invalid-finance-state");
    await expect(repository.loadWallet()).resolves.toEqual(original);
  });
});
