import { afterEach, describe, expect, it } from "vitest";

import { deleteFinanceDatabase } from "@/data/local/database";
import { IndexedDbFinanceRepository } from "@/data/local/finance-repository";
import {
  LEGACY_WALLET_KEY,
  migrateLegacyWallet,
  migrateLegacyWalletFromStorage,
} from "@/data/local/migrate-v2";

const UPDATED_AT = "2026-09-17T08:00:00.000Z";

function legacyWallet(overrides: Record<string, unknown> = {}) {
  return {
    accounts: [
      {
        id: "account-1",
        name: "测试账户",
        balance: 12.34,
        currency: "CNY",
        group: "liquidity",
        category: "bank",
      },
    ],
    transactions: [
      {
        id: "transaction-1",
        accountId: "account-1",
        accountName: "测试账户",
        currency: "CNY",
        amount: 12.34,
        createdAt: UPDATED_AT,
      },
    ],
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

afterEach(async () => {
  await deleteFinanceDatabase();
});

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("v2 → v3 本地迁移", () => {
  it("补齐模型版本、revision、设备和账户时间", () => {
    const result = migrateLegacyWallet(JSON.stringify(legacyWallet()), "device-a");

    expect(result.status).toBe("migrated");
    if (result.status !== "migrated") return;
    expect(result.state).toEqual(
      expect.objectContaining({
        schemaVersion: 3,
        revision: 0,
        updatedAt: UPDATED_AT,
        updatedBy: "device-a",
      }),
    );
    expect(result.state.accounts[0]).toEqual(
      expect.objectContaining({ updatedAt: UPDATED_AT, deletedAt: null }),
    );
    expect(result.state.labels.groups.liquidity).toBe("流动资金");
    expect(result.state.fxRates.USD_TO_CNY).toBeGreaterThan(0);
  });

  it("保留旧版已经存在的标签和汇率", () => {
    const result = migrateLegacyWallet(
      JSON.stringify(
        legacyWallet({
          labels: {
            groups: { liquidity: "现金", income: "收入", investment: "投资" },
            categories: {
              bank: "银行卡",
              alipay: "支付宝",
              wechat: "微信",
              pdd: "拼多多",
              douyin: "抖音",
              dewu: "得物",
              usd: "美元",
              hkd: "港币",
              cny: "人民币",
            },
          },
          fxRates: { USD_TO_CNY: 7.1, HKD_TO_CNY: 0.91 },
        }),
      ),
      "device-a",
    );

    expect(result.status).toBe("migrated");
    if (result.status !== "migrated") return;
    expect(result.state.labels.groups.liquidity).toBe("现金");
    expect(result.state.fxRates).toEqual({ USD_TO_CNY: 7.1, HKD_TO_CNY: 0.91 });
  });

  it("损坏 JSON 或非法旧状态返回原文，不生成空白钱包", () => {
    const brokenJson = "{not-json";
    expect(migrateLegacyWallet(brokenJson, "device-a")).toEqual({
      status: "invalid",
      raw: brokenJson,
      reason: "invalid-json",
    });

    const invalidState = JSON.stringify(legacyWallet({ accounts: "not-an-array" }));
    expect(migrateLegacyWallet(invalidState, "device-a")).toEqual({
      status: "invalid",
      raw: invalidState,
      reason: "invalid-legacy-state",
    });
  });

  it("相同输入重复迁移得到同一结果，不重复生成记录", () => {
    const raw = JSON.stringify(legacyWallet());
    const first = migrateLegacyWallet(raw, "device-a");
    const second = migrateLegacyWallet(raw, "device-a");
    expect(second).toEqual(first);
  });

  it("迁移到 IndexedDB 后保留旧 localStorage 键，重复执行直接复用 v3", async () => {
    const raw = JSON.stringify(legacyWallet());
    const storage = memoryStorage();
    storage.setItem(LEGACY_WALLET_KEY, raw);
    const repository = new IndexedDbFinanceRepository();

    const first = await migrateLegacyWalletFromStorage(storage, repository, "device-a");
    const second = await migrateLegacyWalletFromStorage(storage, repository, "device-a");

    expect(first.status).toBe("migrated");
    expect(second.status).toBe("already-migrated");
    expect(storage.getItem(LEGACY_WALLET_KEY)).toBe(raw);
    await expect(repository.loadWallet()).resolves.toEqual(
      first.status === "migrated" ? first.state : null,
    );
  });
});
