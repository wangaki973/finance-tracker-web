import type { FinanceStateV3 } from "@/domain/finance/types";

export type MergeContext = {
  now: string;
  deviceId: string;
};

function selectNewestAccount(
  local: FinanceStateV3["accounts"][number],
  cloud: FinanceStateV3["accounts"][number],
) {
  return cloud.updatedAt.localeCompare(local.updatedAt) >= 0 ? cloud : local;
}

export function mergeFinanceStates(
  local: FinanceStateV3,
  cloud: FinanceStateV3,
  context: MergeContext,
): FinanceStateV3 {
  const cloudAccounts = new Map(cloud.accounts.map((account) => [account.id, account]));
  const localIds = new Set(local.accounts.map((account) => account.id));
  const accounts = local.accounts.map((localAccount) => {
    const cloudAccount = cloudAccounts.get(localAccount.id);
    return { ...(cloudAccount ? selectNewestAccount(localAccount, cloudAccount) : localAccount) };
  });
  cloud.accounts.forEach((cloudAccount) => {
    if (!localIds.has(cloudAccount.id)) accounts.push({ ...cloudAccount });
  });

  const transactionsById = new Map(
    local.transactions.map((transaction) => [transaction.id, { ...transaction }]),
  );
  cloud.transactions.forEach((transaction) => {
    transactionsById.set(transaction.id, { ...transaction });
  });
  const transactions = [...transactionsById.values()].sort(
    (left, right) =>
      right.createdAt.localeCompare(left.createdAt) || left.id.localeCompare(right.id),
  );

  const newestState = cloud.updatedAt.localeCompare(local.updatedAt) >= 0 ? cloud : local;
  return {
    schemaVersion: 3,
    revision: cloud.revision,
    updatedAt: context.now,
    updatedBy: context.deviceId,
    accounts,
    transactions,
    labels: {
      groups: { ...newestState.labels.groups },
      categories: { ...newestState.labels.categories },
    },
    fxRates: { ...newestState.fxRates },
  };
}
