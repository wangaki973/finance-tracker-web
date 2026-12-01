import { afterEach, describe, expect, it } from "vitest";

import { deleteFinanceDatabase } from "@/data/local/database";
import { IndexedDbFinanceRepository } from "@/data/local/finance-repository";
import { IndexedDbSnapshotRepository } from "@/data/local/snapshot-repository";
import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { FinanceStateV3 } from "@/domain/finance/types";

const BASE_TIME = Date.parse("2026-09-17T08:00:00.000Z");

function time(offsetMinutes: number) {
  return new Date(BASE_TIME + offsetMinutes * 60_000).toISOString();
}

afterEach(async () => {
  await deleteFinanceDatabase();
});

describe("本地钱包快照", () => {
  it("保存快照的时间、原因和独立钱包副本", async () => {
    const repository = new IndexedDbSnapshotRepository();
    const state = createEmptyFinanceState(time(0), "device-a");
    await repository.create(state, "before-migration", {
      id: "snapshot-1",
      createdAt: time(1),
    });
    state.labels.groups.liquidity = "被修改";

    const snapshots = await repository.list();
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toEqual(
      expect.objectContaining({
        id: "snapshot-1",
        createdAt: time(1),
        reason: "before-migration",
      }),
    );
    expect(snapshots[0].state.labels.groups.liquidity).toBe("流动资金");
    expect(JSON.stringify(snapshots[0])).not.toContain("password");
  });

  it("只保留最近 10 份并按新到旧排列", async () => {
    const repository = new IndexedDbSnapshotRepository();
    for (let index = 0; index < 12; index += 1) {
      await repository.create(
        createEmptyFinanceState(time(index), "device-a"),
        "before-upload",
        { id: `snapshot-${index.toString().padStart(2, "0")}`, createdAt: time(index) },
      );
    }

    const snapshots = await repository.list();
    expect(snapshots).toHaveLength(10);
    expect(snapshots[0].id).toBe("snapshot-11");
    expect(snapshots.at(-1)?.id).toBe("snapshot-02");
  });

  it("恢复快照会成为新的本地修改并保留当前同步基线", async () => {
    const snapshots = new IndexedDbSnapshotRepository();
    const finances = new IndexedDbFinanceRepository();
    const state = createEmptyFinanceState(time(0), "device-a");
    await snapshots.create(state, "before-download", { id: "snapshot-1", createdAt: time(1) });

    const restored = await snapshots.restore("snapshot-1", finances, {
      restoredAt: time(2),
      deviceId: "device-b",
      baseRevision: 5,
    });

    expect(restored.updatedAt).toBe(time(2));
    expect(restored.updatedBy).toBe("device-b");
    await expect(finances.loadWallet()).resolves.toEqual(restored);
    await expect(finances.loadSyncMeta()).resolves.toEqual({
      deviceId: "device-b",
      baseRevision: 5,
      localDirty: true,
      lastSyncedAt: null,
    });
  });

  it("拒绝保存非法钱包，也不创建快照", async () => {
    const repository = new IndexedDbSnapshotRepository();
    const invalid = {
      ...createEmptyFinanceState(time(0), "device-a"),
      schemaVersion: 2,
    } as unknown as FinanceStateV3;

    await expect(
      repository.create(invalid, "before-upload", { id: "snapshot-1", createdAt: time(1) }),
    ).rejects.toThrow("invalid-finance-state");
    await expect(repository.list()).resolves.toEqual([]);
  });
});
