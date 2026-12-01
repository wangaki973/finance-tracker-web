import { describe, expect, it } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { AccountV3, FinanceStateV3, TransactionV3 } from "@/domain/finance/types";
import { createWalletDiff, walletContentsAreEquivalent } from "@/domain/merge/diff";
import { mergeFinanceStates } from "@/domain/merge/merge";

const OLD = "2026-09-17T08:00:00.000Z";
const NEW = "2026-09-17T09:00:00.000Z";
const MERGED = "2026-09-17T10:00:00.000Z";

function account(id: string, updatedAt: string, balance: number, deletedAt: string | null = null): AccountV3 {
  return {
    id,
    name: id,
    balance,
    currency: "CNY",
    group: "liquidity",
    category: "bank",
    updatedAt,
    deletedAt,
  };
}

function transaction(id: string, createdAt: string, amount: number): TransactionV3 {
  return {
    id,
    accountId: "shared",
    accountName: "shared",
    currency: "CNY",
    amount,
    createdAt,
  };
}

function wallet(
  accounts: AccountV3[],
  transactions: TransactionV3[],
  updatedAt: string,
  revision: number,
): FinanceStateV3 {
  return {
    ...createEmptyFinanceState(updatedAt, "source-device"),
    revision,
    accounts,
    transactions,
  };
}

describe("钱包确定性合并", () => {
  it("保留两侧独有账户，同 ID 选择 updatedAt 更新的一侧", () => {
    const local = wallet(
      [account("local-only", NEW, 10), account("shared", OLD, 20)],
      [],
      NEW,
      2,
    );
    const cloud = wallet(
      [account("cloud-only", NEW, 30), account("shared", NEW, 99)],
      [],
      NEW,
      5,
    );

    const merged = mergeFinanceStates(local, cloud, { now: MERGED, deviceId: "device-merge" });
    expect(merged.accounts.map((item) => item.id)).toEqual([
      "local-only",
      "shared",
      "cloud-only",
    ]);
    expect(merged.accounts.find((item) => item.id === "shared")?.balance).toBe(99);
    expect(merged.revision).toBe(5);
    expect(merged.updatedAt).toBe(MERGED);
    expect(merged.updatedBy).toBe("device-merge");
  });

  it("较新的删除标记胜过旧账户内容", () => {
    const local = wallet([account("shared", NEW, 20, NEW)], [], NEW, 2);
    const cloud = wallet([account("shared", OLD, 99)], [], OLD, 5);
    const merged = mergeFinanceStates(local, cloud, { now: MERGED, deviceId: "device-merge" });
    expect(merged.accounts[0].deletedAt).toBe(NEW);
  });

  it("流水按 ID 去重并按时间从新到旧排列", () => {
    const local = wallet([], [transaction("shared-txn", OLD, 1), transaction("local-txn", NEW, 2)], NEW, 2);
    const cloud = wallet([], [transaction("shared-txn", OLD, 1), transaction("cloud-txn", NEW, 3)], NEW, 5);
    const merged = mergeFinanceStates(local, cloud, { now: MERGED, deviceId: "device-merge" });
    expect(merged.transactions.map((item) => item.id)).toEqual([
      "cloud-txn",
      "local-txn",
      "shared-txn",
    ]);
  });

  it("标签和汇率使用整份更新时间更新的一侧，时间相同优先云端", () => {
    const local = wallet([], [], OLD, 2);
    local.labels.groups.liquidity = "本地旧标签";
    local.fxRates.USD_TO_CNY = 6;
    const cloud = wallet([], [], NEW, 5);
    cloud.labels.groups.liquidity = "云端新标签";
    cloud.fxRates.USD_TO_CNY = 7;

    const merged = mergeFinanceStates(local, cloud, { now: MERGED, deviceId: "device-merge" });
    expect(merged.labels.groups.liquidity).toBe("云端新标签");
    expect(merged.fxRates.USD_TO_CNY).toBe(7);
  });

  it("重复合并不会产生重复账户或流水", () => {
    const local = wallet([account("local", NEW, 1)], [transaction("txn-local", NEW, 1)], NEW, 2);
    const cloud = wallet([account("cloud", NEW, 2)], [transaction("txn-cloud", NEW, 2)], NEW, 5);
    const once = mergeFinanceStates(local, cloud, { now: MERGED, deviceId: "device-merge" });
    const twice = mergeFinanceStates(once, cloud, { now: MERGED, deviceId: "device-merge" });
    expect(twice.accounts).toEqual(once.accounts);
    expect(twice.transactions).toEqual(once.transactions);
  });

  it("忽略对象属性顺序、数组顺序和同步元数据，只比较财务内容", () => {
    const firstAccount = account("first", OLD, 10);
    const secondAccount = account("second", NEW, 20);
    const firstTransaction = transaction("first-txn", OLD, 1);
    const secondTransaction = transaction("second-txn", NEW, 2);
    const local = wallet(
      [firstAccount, secondAccount],
      [firstTransaction, secondTransaction],
      OLD,
      3,
    );
    const reorderedFirstAccount: AccountV3 = {
      deletedAt: null,
      updatedAt: NEW,
      category: firstAccount.category,
      group: firstAccount.group,
      currency: firstAccount.currency,
      balance: firstAccount.balance,
      name: firstAccount.name,
      id: firstAccount.id,
    };
    const cloud: FinanceStateV3 = {
      ...structuredClone(local),
      revision: 9,
      updatedAt: NEW,
      updatedBy: "cloud-device",
      accounts: [secondAccount, reorderedFirstAccount],
      transactions: [secondTransaction, firstTransaction],
    };

    expect(walletContentsAreEquivalent(local, cloud)).toBe(true);
    expect(createWalletDiff(local, cloud).changedAccountIds).toEqual([]);
  });

  it("金额和删除状态的真实变化仍被识别", () => {
    const local = wallet([account("shared", OLD, 10)], [], OLD, 3);
    const changedBalance = structuredClone(local);
    changedBalance.accounts[0].balance = 11;
    const deleted = structuredClone(local);
    deleted.accounts[0].deletedAt = NEW;

    expect(walletContentsAreEquivalent(local, changedBalance)).toBe(false);
    expect(walletContentsAreEquivalent(local, deleted)).toBe(false);
  });

  it("账户、流水、标签和汇率的真实变化都不会被忽略", () => {
    const local = wallet(
      [account("shared", OLD, 10)],
      [transaction("shared-txn", OLD, 1)],
      OLD,
      3,
    );
    const changedAccount = structuredClone(local);
    changedAccount.accounts[0].name = "新名称";
    const changedTransaction = structuredClone(local);
    changedTransaction.transactions[0].amount = 2;
    const changedLabel = structuredClone(local);
    changedLabel.labels.groups.liquidity = "新分组";
    const changedRate = structuredClone(local);
    changedRate.fxRates.USD_TO_CNY = 7.5;

    expect(walletContentsAreEquivalent(local, changedAccount)).toBe(false);
    expect(walletContentsAreEquivalent(local, changedTransaction)).toBe(false);
    expect(walletContentsAreEquivalent(local, changedLabel)).toBe(false);
    expect(walletContentsAreEquivalent(local, changedRate)).toBe(false);
  });

  it("分别统计当前账户差异和删除记录差异", () => {
    const activeLocal = account("active", OLD, 10);
    const activeCloud = account("active", NEW, 20);
    const deletedLocal = account("deleted", OLD, 1, OLD);
    const local = wallet([activeLocal, deletedLocal], [], OLD, 3);
    const cloud = wallet([activeCloud], [], NEW, 4);

    const diff = createWalletDiff(local, cloud);

    expect(diff.changedActiveAccountIds).toEqual(["active"]);
    expect(diff.changedDeletedAccountIds).toEqual(["deleted"]);
  });

  it("生成两侧可见摘要和变化账户 ID", () => {
    const local = wallet([account("shared", OLD, 10)], [], OLD, 2);
    const cloud = wallet([account("shared", NEW, 20), account("cloud", NEW, 5)], [], NEW, 5);
    const diff = createWalletDiff(local, cloud);
    expect(diff.local).toEqual(expect.objectContaining({ accountCount: 1, totalAssets: 10 }));
    expect(diff.cloud).toEqual(expect.objectContaining({ accountCount: 2, totalAssets: 25 }));
    expect(diff.changedAccountIds).toEqual(["cloud", "shared"]);
  });
});
