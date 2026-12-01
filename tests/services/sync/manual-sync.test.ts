import { describe, expect, it, vi } from "vitest";

import { RevisionConflictError } from "@/data/cloud/cloud-types";
import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { ManualSyncService } from "@/services/sync/manual-sync";

const NOW = "2026-09-17T08:00:00.000Z";

function wallet(revision: number, updatedAt = NOW): FinanceStateV3 {
  return { ...createEmptyFinanceState(updatedAt, "device-a"), revision };
}

function meta(overrides: Partial<SyncMeta> = {}): SyncMeta {
  return {
    deviceId: "device-a",
    baseRevision: 4,
    localDirty: true,
    lastSyncedAt: null,
    ...overrides,
  };
}

function setup(options: {
  local?: FinanceStateV3 | null;
  syncMeta?: SyncMeta | null;
  cloud?: FinanceStateV3 | null;
} = {}) {
  const localState = options.local === undefined ? wallet(4) : options.local;
  const syncMeta = options.syncMeta === undefined ? meta() : options.syncMeta;
  const cloudState = options.cloud === undefined ? wallet(4) : options.cloud;
  const local = {
    loadWallet: vi.fn().mockResolvedValue(localState),
    loadSyncMeta: vi.fn().mockResolvedValue(syncMeta),
    saveMigratedWallet: vi.fn().mockResolvedValue(undefined),
  };
  const cloud = {
    read: vi.fn().mockResolvedValue(
      cloudState ? { status: "wallet", state: cloudState, migratedFromLegacy: false } : { status: "missing" },
    ),
    write: vi.fn().mockImplementation(async (_userId, expectedRevision, state) => ({
      ...state,
      revision: (expectedRevision ?? 0) + 1,
    })),
  };
  const snapshots = { create: vi.fn().mockResolvedValue({}) };
  let index = 0;
  const service = new ManualSyncService(local, cloud, snapshots, {
    now: () => NOW,
    createId: () => `snapshot-${++index}`,
  });
  return { service, local, cloud, snapshots };
}

describe("手动上传和下载", () => {
  it("按本地 baseRevision 上传，成功后清除待上传标记", async () => {
    const tools = setup();
    const result = await tools.service.uploadLocal("user-1");

    expect(result.status).toBe("success");
    expect(tools.cloud.write).toHaveBeenCalledWith("user-1", 4, expect.objectContaining({ revision: 4 }));
    expect(tools.snapshots.create).toHaveBeenCalledTimes(2);
    expect(tools.local.saveMigratedWallet).toHaveBeenCalledWith(
      expect.objectContaining({ revision: 5 }),
      expect.objectContaining({ baseRevision: 5, localDirty: false, lastSyncedAt: NOW }),
    );
  });

  it("云端为空时以 expectedRevision null 创建第一版", async () => {
    const tools = setup({ cloud: null, syncMeta: meta({ baseRevision: null }) });
    const result = await tools.service.uploadLocal("user-1");
    expect(result.status).toBe("success");
    expect(tools.cloud.write).toHaveBeenCalledWith("user-1", null, expect.any(Object));
  });

  it("云端 revision 已变化时返回冲突，不上传", async () => {
    const tools = setup({ cloud: wallet(5) });
    const result = await tools.service.uploadLocal("user-1");
    expect(result.status).toBe("conflict");
    expect(tools.cloud.write).not.toHaveBeenCalled();
    expect(tools.local.saveMigratedWallet).not.toHaveBeenCalled();
  });

  it("事务期间发生 revision 冲突时重新读取并返回冲突", async () => {
    const tools = setup();
    tools.cloud.write.mockRejectedValueOnce(new RevisionConflictError(5));
    tools.cloud.read
      .mockResolvedValueOnce({ status: "wallet", state: wallet(4), migratedFromLegacy: false })
      .mockResolvedValueOnce({ status: "wallet", state: wallet(5), migratedFromLegacy: false });
    const result = await tools.service.uploadLocal("user-1");
    expect(result.status).toBe("conflict");
    expect(tools.local.saveMigratedWallet).not.toHaveBeenCalled();
  });

  it("本地干净时下载云端，并在替换前备份本地", async () => {
    const cloudState = wallet(5, "2026-09-17T09:00:00.000Z");
    const tools = setup({ cloud: cloudState, syncMeta: meta({ baseRevision: 4, localDirty: false }) });
    const result = await tools.service.downloadCloud("user-1");
    expect(result.status).toBe("success");
    expect(tools.snapshots.create).toHaveBeenCalled();
    expect(tools.local.saveMigratedWallet).toHaveBeenCalledWith(
      cloudState,
      expect.objectContaining({ baseRevision: 5, localDirty: false }),
    );
  });

  it("本地有未上传修改时下载返回冲突，不覆盖手机", async () => {
    const tools = setup({ cloud: wallet(5), syncMeta: meta({ localDirty: true }) });
    const result = await tools.service.downloadCloud("user-1");
    expect(result.status).toBe("conflict");
    expect(tools.local.saveMigratedWallet).not.toHaveBeenCalled();
  });

  it("断网时保留本地并返回 offline", async () => {
    const tools = setup();
    tools.cloud.read.mockRejectedValue({ code: "unavailable" });
    const result = await tools.service.uploadLocal("user-1");
    expect(result.status).toBe("offline");
    expect(tools.local.saveMigratedWallet).not.toHaveBeenCalled();
  });
});
