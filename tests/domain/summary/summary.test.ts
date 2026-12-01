import { describe, expect, it } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { AccountV3, FinanceStateV3 } from "@/domain/finance/types";
import {
  convertToCny,
  getCategoryTotal,
  getGroupTotals,
  getTotalAssets,
} from "@/domain/summary/summary";

const NOW = "2026-09-17T08:00:00.000Z";

function account(overrides: Partial<AccountV3> & Pick<AccountV3, "id">): AccountV3 {
  return {
    id: overrides.id,
    name: overrides.id,
    balance: 0,
    currency: "CNY",
    group: "liquidity",
    category: "bank",
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  };
}

function stateWithCurrencies(): FinanceStateV3 {
  return {
    ...createEmptyFinanceState(NOW, "device-a"),
    fxRates: { USD_TO_CNY: 6.8, HKD_TO_CNY: 0.86 },
    accounts: [
      account({ id: "cny", balance: 100 }),
      account({
        id: "usd",
        balance: 10,
        currency: "USD",
        group: "investment",
        category: "usd",
      }),
      account({
        id: "hkd",
        balance: 100,
        currency: "HKD",
        group: "investment",
        category: "hkd",
      }),
      account({ id: "income", balance: -5, group: "income", category: "pdd" }),
      account({ id: "deleted", balance: 9999, deletedAt: NOW }),
    ],
  };
}

describe("资产汇总", () => {
  it("按照当前汇率把三种币种换算为人民币", () => {
    const rates = { USD_TO_CNY: 6.8, HKD_TO_CNY: 0.86 };
    expect(convertToCny(100, "CNY", rates)).toBe(100);
    expect(convertToCny(10, "USD", rates)).toBeCloseTo(68);
    expect(convertToCny(100, "HKD", rates)).toBeCloseTo(86);
  });

  it("分类合计保持原币种数值并排除已删除账户", () => {
    const state = stateWithCurrencies();
    expect(getCategoryTotal(state, "liquidity", "bank")).toBe(100);
    expect(getCategoryTotal(state, "investment", "usd")).toBe(10);
  });

  it("分组合计统一折算为人民币", () => {
    expect(getGroupTotals(stateWithCurrencies())).toEqual({
      liquidity: 100,
      income: -5,
      investment: 154,
    });
  });

  it("总资产汇总所有分组并允许负值", () => {
    expect(getTotalAssets(stateWithCurrencies())).toBeCloseTo(249);
  });

  it("零账户状态的所有汇总都是 0", () => {
    const state = createEmptyFinanceState(NOW, "device-a");
    expect(getGroupTotals(state)).toEqual({ liquidity: 0, income: 0, investment: 0 });
    expect(getTotalAssets(state)).toBe(0);
  });
});
