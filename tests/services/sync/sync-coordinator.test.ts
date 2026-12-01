import { describe, expect, it, vi } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { SyncCoordinator } from "@/services/sync/sync-coordinator";

const NOW = "2026-10-06T08:00:00.000Z";

describe("同步协调器离线启动", () => {
  it("云端不可达时保留本机钱包和同步元数据", async () => {
    const local = createEmptyFinanceState(NOW, "device-a");
    const meta: SyncMeta = {
      deviceId: "device-a",
      baseRevision: 4,
      localDirty: true,
      lastSyncedAt: NOW,
    };
    const localRepository = {
      loadWallet: vi.fn().mockResolvedValue(local),
      loadSyncMeta: vi.fn().mockResolvedValue(meta),
      saveMigratedWallet: vi.fn(),
    };
    const coordinator = new SyncCoordinator(localRepository, {
      read: vi.fn().mockRejectedValue({ code: "unavailable" }),
    });

    const session = await coordinator.initialize("user-1");

    expect(session).toEqual({
      status: "offline-pending",
      local,
      cloud: null,
      meta,
      error: "当前网络不可用，云端同步已暂停。",
    });
    expect(localRepository.saveMigratedWallet).not.toHaveBeenCalled();
  });

  it("非网络错误仍交给上层显示，不伪装成退出登录", async () => {
    const failure = { code: "permission-denied" };
    const coordinator = new SyncCoordinator(
      {
        loadWallet: vi.fn().mockResolvedValue(null),
        loadSyncMeta: vi.fn().mockResolvedValue(null),
        saveMigratedWallet: vi.fn(),
      },
      { read: vi.fn().mockRejectedValue(failure) },
    );

    await expect(coordinator.initialize("user-1")).rejects.toBe(failure);
  });

  it("财务内容一致时对齐云端 revision 并清除无效 dirty", async () => {
    const local: FinanceStateV3 = {
      ...createEmptyFinanceState("2026-11-10T08:00:00.000Z", "local-device"),
      revision: 3,
    };
    const cloud: FinanceStateV3 = {
      ...structuredClone(local),
      revision: 9,
      updatedAt: "2026-11-10T09:00:00.000Z",
      updatedBy: "cloud-device",
    };
    const localMeta: SyncMeta = {
      deviceId: "local-device",
      baseRevision: 3,
      localDirty: true,
      lastSyncedAt: null,
    };
    const localRepository = {
      loadWallet: vi.fn().mockResolvedValue(local),
      loadSyncMeta: vi.fn().mockResolvedValue(localMeta),
      saveMigratedWallet: vi.fn().mockResolvedValue(undefined),
    };
    const coordinator = new SyncCoordinator(localRepository, {
      read: vi.fn().mockResolvedValue({
        status: "wallet",
        state: cloud,
        migratedFromLegacy: false,
      }),
    });

    const session = await coordinator.initialize("user-1");

    expect(session.status).toBe("clean");
    expect(session.local).toEqual(cloud);
    expect(session.meta).toEqual({
      deviceId: "local-device",
      baseRevision: 9,
      localDirty: false,
      lastSyncedAt: cloud.updatedAt,
    });
    expect(localRepository.saveMigratedWallet).toHaveBeenCalledWith(cloud, session.meta);
  });
});
