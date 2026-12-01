import { describe, expect, it } from "vitest";

import { isFinanceStateV3 } from "@/domain/finance/schema";
import type { FinanceStateV3 } from "@/domain/finance/types";

function validState(): FinanceStateV3 {
  return {
    schemaVersion: 3,
    revision: 4,
    updatedAt: "2026-09-17T08:00:00.000Z",
    updatedBy: "device-a",
    accounts: [
      {
        id: "account-1",
        name: "测试账户",
        balance: 100.25,
        currency: "CNY",
        group: "liquidity",
        category: "bank",
        updatedAt: "2026-09-17T08:00:00.000Z",
        deletedAt: null,
      },
    ],
    transactions: [
      {
        id: "transaction-1",
        accountId: "account-1",
        accountName: "测试账户",
        currency: "CNY",
        amount: 100.25,
        createdAt: "2026-09-17T08:00:00.000Z",
      },
    ],
    labels: {
      groups: {
        liquidity: "流动资金",
        income: "赚钱",
        investment: "理财",
      },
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
    fxRates: {
      USD_TO_CNY: 6.8,
      HKD_TO_CNY: 0.86,
    },
  };
}

describe("FinanceStateV3 运行时校验", () => {
  it("接受完整且合法的 v3 状态", () => {
    expect(isFinanceStateV3(validState())).toBe(true);
  });

  it("拒绝缺少 schemaVersion 的旧状态", () => {
    const { schemaVersion: _schemaVersion, ...legacy } = validState();
    expect(isFinanceStateV3(legacy)).toBe(false);
  });

  it("拒绝非有限金额", () => {
    const candidate = validState();
    candidate.accounts[0].balance = Number.NaN;
    expect(isFinanceStateV3(candidate)).toBe(false);
  });

  it("拒绝空白或重复的稳定 ID", () => {
    const blankId = validState();
    blankId.accounts[0].id = " ";
    expect(isFinanceStateV3(blankId)).toBe(false);

    const duplicateId = validState();
    duplicateId.accounts.push({ ...duplicateId.accounts[0] });
    expect(isFinanceStateV3(duplicateId)).toBe(false);
  });

  it("允许带删除时间的账户用于跨设备合并", () => {
    const candidate = validState();
    candidate.accounts[0].deletedAt = "2026-09-17T09:00:00.000Z";
    expect(isFinanceStateV3(candidate)).toBe(true);
  });
});
