import { describe, expect, it } from "vitest";

import {
  addAccount,
  changeAccountBalance,
  deleteAccount,
  renameAccount,
  setAccountBalance,
  type FinanceCommandContext,
} from "@/domain/finance/commands";
import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { AccountV3, FinanceStateV3 } from "@/domain/finance/types";

const START = "2026-09-17T08:00:00.000Z";
const NEXT = "2026-09-17T09:00:00.000Z";

function context(ids = ["generated-1"]): FinanceCommandContext {
  let index = 0;
  return {
    now: NEXT,
    deviceId: "device-b",
    createId: () => ids[index++] ?? `generated-${index}`,
  };
}

function stateWithAccount(): FinanceStateV3 {
  const state = createEmptyFinanceState(START, "device-a");
  const account: AccountV3 = {
    id: "account-1",
    name: "原账户",
    balance: 100,
    currency: "CNY",
    group: "liquidity",
    category: "bank",
    updatedAt: START,
    deletedAt: null,
  };
  return { ...state, accounts: [account] };
}

describe("财务命令", () => {
  it("新增账户时使用注入的稳定 ID 并保持输入不可变", () => {
    const original = createEmptyFinanceState(START, "device-a");
    const next = addAccount(
      original,
      {
        name: "  新账户  ",
        balance: 10.126,
        currency: "CNY",
        group: "liquidity",
        category: "bank",
      },
      context(["account-new"]),
    );

    expect(original.accounts).toHaveLength(0);
    expect(next.accounts).toEqual([
      expect.objectContaining({
        id: "account-new",
        name: "新账户",
        balance: 10.13,
        updatedAt: NEXT,
        deletedAt: null,
      }),
    ]);
    expect(next.updatedAt).toBe(NEXT);
    expect(next.updatedBy).toBe("device-b");
  });

  it("改名会更新账户与钱包时间，空白名称不产生修改", () => {
    const original = stateWithAccount();
    const renamed = renameAccount(original, "account-1", "  新名称 ", context());

    expect(renamed.accounts[0].name).toBe("新名称");
    expect(renamed.accounts[0].updatedAt).toBe(NEXT);
    expect(renameAccount(original, "account-1", "   ", context())).toBe(original);
  });

  it("删除账户只写删除标记，不物理移除", () => {
    const original = stateWithAccount();
    const next = deleteAccount(original, "account-1", context());

    expect(next.accounts).toHaveLength(1);
    expect(next.accounts[0].deletedAt).toBe(NEXT);
    expect(original.accounts[0].deletedAt).toBeNull();
  });

  it("快速加减更新余额并生成一条流水", () => {
    const original = stateWithAccount();
    const next = changeAccountBalance(original, "account-1", -12.345, context(["txn-1"]));

    expect(next.accounts[0].balance).toBe(87.66);
    expect(next.transactions).toEqual([
      {
        id: "txn-1",
        accountId: "account-1",
        accountName: "原账户",
        currency: "CNY",
        amount: -12.34,
        createdAt: NEXT,
      },
    ]);
  });

  it("直接设置目标余额时记录自动计算的差额", () => {
    const original = stateWithAccount();
    const next = setAccountBalance(original, "account-1", -20.1, context(["txn-2"]));

    expect(next.accounts[0].balance).toBe(-20.1);
    expect(next.transactions[0].amount).toBe(-120.1);
  });

  it("非法金额、零变动、已删除或不存在账户不产生修改", () => {
    const original = stateWithAccount();
    const deleted = deleteAccount(original, "account-1", context());

    expect(changeAccountBalance(original, "account-1", Number.NaN, context())).toBe(original);
    expect(changeAccountBalance(original, "account-1", 0, context())).toBe(original);
    expect(changeAccountBalance(original, "missing", 10, context())).toBe(original);
    expect(changeAccountBalance(deleted, "account-1", 10, context())).toBe(deleted);
    expect(setAccountBalance(original, "account-1", Number.POSITIVE_INFINITY, context())).toBe(original);
  });
});
