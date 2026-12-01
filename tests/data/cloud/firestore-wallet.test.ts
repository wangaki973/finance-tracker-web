import { describe, expect, it, vi } from "vitest";

import {
  FirestoreWalletGateway,
  type CloudDocumentAdapter,
} from "@/data/cloud/firestore-wallet";
import { RevisionConflictError } from "@/data/cloud/cloud-types";
import { createEmptyFinanceState } from "@/domain/finance/defaults";

const NOW = "2026-09-17T08:00:00.000Z";

function adapter(overrides: Partial<CloudDocumentAdapter> = {}): CloudDocumentAdapter {
  return {
    readDocument: vi.fn().mockResolvedValue(null),
    writeIfRevision: vi.fn().mockImplementation(async (_userId, expectedRevision, nextState) => ({
      ...nextState,
      revision: (expectedRevision ?? 0) + 1,
    })),
    observeDocument: vi.fn(() => () => undefined),
    ...overrides,
  };
}

describe("Firestore 钱包网关", () => {
  it("读取缺失云文档时返回 missing", async () => {
    const gateway = new FirestoreWalletGateway(adapter(), "device-a");
    await expect(gateway.read("user-1")).resolves.toEqual({ status: "missing" });
  });

  it("读取并校验 v3 云文档", async () => {
    const state = { ...createEmptyFinanceState(NOW, "device-a"), revision: 3 };
    const gateway = new FirestoreWalletGateway(
      adapter({ readDocument: vi.fn().mockResolvedValue(state) }),
      "device-b",
    );
    await expect(gateway.read("user-1")).resolves.toEqual({
      status: "wallet",
      state,
      migratedFromLegacy: false,
    });
  });

  it("把旧云文档只读映射为 v3，不在读取时写回", async () => {
    const legacy = {
      accounts: [],
      transactions: [],
      updatedAt: NOW,
    };
    const cloud = adapter({ readDocument: vi.fn().mockResolvedValue(legacy) });
    const gateway = new FirestoreWalletGateway(cloud, "device-b");
    const result = await gateway.read("user-1");

    expect(result).toEqual({
      status: "wallet",
      state: expect.objectContaining({ schemaVersion: 3, revision: 0, updatedBy: "device-b" }),
      migratedFromLegacy: true,
    });
    expect(cloud.writeIfRevision).not.toHaveBeenCalled();
  });

  it("上传时携带期望 revision，并只接受适配器确认的新 revision", async () => {
    const cloud = adapter();
    const gateway = new FirestoreWalletGateway(cloud, "device-a");
    const state = { ...createEmptyFinanceState(NOW, "device-a"), revision: 4 };

    const written = await gateway.write("user-1", 4, state);

    expect(cloud.writeIfRevision).toHaveBeenCalledWith(
      "user-1",
      4,
      expect.objectContaining({ revision: 4 }),
    );
    expect(written.revision).toBe(5);
  });

  it("并发 revision 不一致时传播冲突，不能降级为无条件覆盖", async () => {
    const conflict = new RevisionConflictError(5);
    const cloud = adapter({ writeIfRevision: vi.fn().mockRejectedValue(conflict) });
    const gateway = new FirestoreWalletGateway(cloud, "device-a");

    await expect(
      gateway.write("user-1", 4, createEmptyFinanceState(NOW, "device-a")),
    ).rejects.toBe(conflict);
  });
});
