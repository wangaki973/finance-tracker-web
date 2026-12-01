import { describe, expect, it } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { createInitialSyncSession, reduceSyncSession } from "@/services/sync/sync-machine";
import { SyncCoordinator } from "@/services/sync/sync-coordinator";
import { vi } from "vitest";

const OLD = "2026-09-17T08:00:00.000Z";
const NEW = "2026-09-17T09:00:00.000Z";

function wallet(updatedAt = OLD, revision = 0): FinanceStateV3 {
  return { ...createEmptyFinanceState(updatedAt, "device-a"), revision };
}

function meta(overrides: Partial<SyncMeta> = {}): SyncMeta {
  return {
    deviceId: "device-a",
    baseRevision: null,
    localDirty: false,
    lastSyncedAt: null,
    ...overrides,
  };
}

describe("同步状态机", () => {
  it("本地无有效数据、云端有数据时标记为可安全采用云端", () => {
    const session = createInitialSyncSession({
      local: null,
      cloud: { status: "wallet", state: wallet(NEW, 4), migratedFromLegacy: false },
      meta: null,
    });
    expect(session.status).toBe("cloud-newer");
    expect(session.cloud?.revision).toBe(4);
  });

  it("本地有数据、云端为空时等待用户确认上传", () => {
    const local = wallet(NEW, 0);
    local.accounts.push({
      id: "local",
      name: "本地账户",
      balance: 1,
      currency: "CNY",
      group: "liquidity",
      category: "bank",
      updatedAt: NEW,
      deletedAt: null,
    });
    const session = createInitialSyncSession({ local, cloud: { status: "missing" }, meta: meta({ localDirty: true }) });
    expect(session.status).toBe("local-dirty");
  });

  it("两侧内容一致时进入 clean", () => {
    const state = wallet(NEW, 4);
    const session = createInitialSyncSession({
      local: state,
      cloud: { status: "wallet", state: structuredClone(state), migratedFromLegacy: false },
      meta: meta({ baseRevision: 4 }),
    });
    expect(session.status).toBe("clean");
  });

  it("只有 revision、钱包时间、设备和账户时间不同仍进入 clean", () => {
    const local = wallet(OLD, 3);
    local.accounts.push({
      id: "shared",
      name: "同一账户",
      balance: 10,
      currency: "CNY",
      group: "liquidity",
      category: "bank",
      updatedAt: OLD,
      deletedAt: null,
    });
    const cloud = structuredClone(local);
    cloud.revision = 9;
    cloud.updatedAt = NEW;
    cloud.updatedBy = "cloud-device";
    cloud.accounts[0].updatedAt = NEW;

    const session = createInitialSyncSession({
      local,
      cloud: { status: "wallet", state: cloud, migratedFromLegacy: false },
      meta: meta({ baseRevision: 3, localDirty: true }),
    });

    expect(session.status).toBe("clean");
  });

  it("两侧都有不同数据时进入 conflict，不自动选择任一侧", () => {
    const local = wallet(OLD, 3);
    const cloud = wallet(NEW, 4);
    cloud.fxRates.USD_TO_CNY = 7.1;
    const session = createInitialSyncSession({
      local,
      cloud: { status: "wallet", state: cloud, migratedFromLegacy: false },
      meta: meta({ baseRevision: 3, localDirty: true }),
    });
    expect(session.status).toBe("conflict");
    expect(session.local).toBe(local);
    expect(session.cloud).toBe(cloud);
  });

  it("本地干净时收到远端新版，只提示 cloud-newer，不替换本地", () => {
    const local = wallet(OLD, 3);
    const initial = createInitialSyncSession({
      local,
      cloud: { status: "wallet", state: structuredClone(local), migratedFromLegacy: false },
      meta: meta({ baseRevision: 3 }),
    });
    const remote = wallet(NEW, 4);
    remote.fxRates.USD_TO_CNY = 7.5;
    const next = reduceSyncSession(initial, { type: "remote-wallet", state: remote });
    expect(next.status).toBe("cloud-newer");
    expect(next.local).toBe(local);
    expect(next.cloud).toBe(remote);
  });

  it("本地有未上传修改时收到远端新版进入 conflict", () => {
    const local = wallet(NEW, 3);
    const initial = createInitialSyncSession({
      local,
      cloud: { status: "wallet", state: wallet(OLD, 3), migratedFromLegacy: false },
      meta: meta({ baseRevision: 3, localDirty: true }),
    });
    const remote = wallet(NEW, 4);
    remote.fxRates.USD_TO_CNY = 7.5;
    const next = reduceSyncSession(initial, { type: "remote-wallet", state: remote });
    expect(next.status).toBe("conflict");
    expect(next.local).toBe(local);
  });

  it("离线失败保留本地并标记 offline-pending", () => {
    const local = wallet(NEW, 3);
    const initial = createInitialSyncSession({ local, cloud: { status: "missing" }, meta: meta({ localDirty: true }) });
    const next = reduceSyncSession(initial, { type: "failure", message: "offline", offline: true });
    expect(next.status).toBe("offline-pending");
    expect(next.local).toBe(local);
  });

  it("协调器在仅云端有数据时安全写入本地并建立同步基线", async () => {
    const cloud = wallet(NEW, 4);
    const localRepository = {
      loadWallet: vi.fn().mockResolvedValue(null),
      loadSyncMeta: vi.fn().mockResolvedValue(null),
      saveMigratedWallet: vi.fn().mockResolvedValue(undefined),
    };
    const coordinator = new SyncCoordinator(localRepository, {
      read: vi.fn().mockResolvedValue({ status: "wallet", state: cloud, migratedFromLegacy: false }),
    });

    const session = await coordinator.initialize("user-1");
    expect(session.status).toBe("clean");
    expect(localRepository.saveMigratedWallet).toHaveBeenCalledWith(
      cloud,
      expect.objectContaining({ baseRevision: 4, localDirty: false }),
    );
  });

  it("协调器遇到两侧差异时不写本地也不写云端", async () => {
    const local = wallet(OLD, 3);
    local.accounts.push({
      id: "local",
      name: "本地账户",
      balance: 1,
      currency: "CNY",
      group: "liquidity",
      category: "bank",
      updatedAt: OLD,
      deletedAt: null,
    });
    const cloud = wallet(NEW, 4);
    const localRepository = {
      loadWallet: vi.fn().mockResolvedValue(local),
      loadSyncMeta: vi.fn().mockResolvedValue(meta({ baseRevision: 3, localDirty: true })),
      saveMigratedWallet: vi.fn(),
    };
    const cloudGateway = {
      read: vi.fn().mockResolvedValue({ status: "wallet", state: cloud, migratedFromLegacy: false }),
    };
    const coordinator = new SyncCoordinator(localRepository, cloudGateway);

    const session = await coordinator.initialize("user-1");
    expect(session.status).toBe("conflict");
    expect(localRepository.saveMigratedWallet).not.toHaveBeenCalled();
  });
});
