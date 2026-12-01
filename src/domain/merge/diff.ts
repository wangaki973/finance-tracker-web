import type { AccountV3, FinanceStateV3, TransactionV3 } from "@/domain/finance/types";
import { getTotalAssets } from "@/domain/summary/summary";

export type WalletSideSummary = {
  updatedAt: string;
  accountCount: number;
  transactionCount: number;
  totalAssets: number;
};

export type WalletDiff = {
  local: WalletSideSummary;
  cloud: WalletSideSummary;
  changedAccountIds: string[];
  changedActiveAccountIds: string[];
  changedDeletedAccountIds: string[];
};

function accountsAreEquivalent(left: AccountV3, right: AccountV3) {
  return (
    left.id === right.id &&
    left.name === right.name &&
    left.balance === right.balance &&
    left.currency === right.currency &&
    left.group === right.group &&
    left.category === right.category &&
    (left.deletedAt === null) === (right.deletedAt === null)
  );
}

function transactionsAreEquivalent(left: TransactionV3, right: TransactionV3) {
  return (
    left.id === right.id &&
    left.accountId === right.accountId &&
    left.accountName === right.accountName &&
    left.currency === right.currency &&
    left.amount === right.amount &&
    left.createdAt === right.createdAt
  );
}

function recordsAreEquivalent(
  left: Record<string, string>,
  right: Record<string, string>,
) {
  const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
  return keys.every((key) => left[key] === right[key]);
}

function collectionsAreEquivalent<T extends { id: string }>(
  left: T[],
  right: T[],
  compare: (leftItem: T, rightItem: T) => boolean,
) {
  if (left.length !== right.length) return false;
  const rightById = new Map(right.map((item) => [item.id, item]));
  return left.every((leftItem) => {
    const rightItem = rightById.get(leftItem.id);
    return rightItem ? compare(leftItem, rightItem) : false;
  });
}

export function walletContentsAreEquivalent(left: FinanceStateV3, right: FinanceStateV3) {
  return (
    collectionsAreEquivalent(left.accounts, right.accounts, accountsAreEquivalent) &&
    collectionsAreEquivalent(left.transactions, right.transactions, transactionsAreEquivalent) &&
    recordsAreEquivalent(left.labels.groups, right.labels.groups) &&
    recordsAreEquivalent(left.labels.categories, right.labels.categories) &&
    left.fxRates.USD_TO_CNY === right.fxRates.USD_TO_CNY &&
    left.fxRates.HKD_TO_CNY === right.fxRates.HKD_TO_CNY
  );
}

function summarize(state: FinanceStateV3): WalletSideSummary {
  return {
    updatedAt: state.updatedAt,
    accountCount: state.accounts.filter((account) => account.deletedAt === null).length,
    transactionCount: state.transactions.length,
    totalAssets: getTotalAssets(state),
  };
}

export function createWalletDiff(local: FinanceStateV3, cloud: FinanceStateV3): WalletDiff {
  const localAccounts = new Map(local.accounts.map((account) => [account.id, account]));
  const cloudAccounts = new Map(cloud.accounts.map((account) => [account.id, account]));
  const accountIds = [...new Set([...localAccounts.keys(), ...cloudAccounts.keys()])].sort();
  const changedAccountIds = accountIds.filter((id) => {
    const localAccount = localAccounts.get(id);
    const cloudAccount = cloudAccounts.get(id);
    return !localAccount || !cloudAccount || !accountsAreEquivalent(localAccount, cloudAccount);
  });
  const changedActiveAccountIds = changedAccountIds.filter((id) => {
    const localAccount = localAccounts.get(id);
    const cloudAccount = cloudAccounts.get(id);
    return localAccount?.deletedAt === null || cloudAccount?.deletedAt === null;
  });
  const changedDeletedAccountIds = changedAccountIds.filter(
    (id) => !changedActiveAccountIds.includes(id),
  );

  return {
    local: summarize(local),
    cloud: summarize(cloud),
    changedAccountIds,
    changedActiveAccountIds,
    changedDeletedAccountIds,
  };
}
