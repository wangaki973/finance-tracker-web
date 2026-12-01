import { createWalletDiff } from "@/domain/merge/diff";
import { mergeFinanceStates, type MergeContext } from "@/domain/merge/merge";
import type { FinanceStateV3 } from "@/domain/finance/types";

export function presentConflict(
  local: FinanceStateV3,
  cloud: FinanceStateV3,
  context: MergeContext,
) {
  const diff = createWalletDiff(local, cloud);
  const merged = mergeFinanceStates(local, cloud, context);
  return {
    diff,
    merged,
    activeMergedAccounts: merged.accounts.filter((account) => account.deletedAt === null).length,
    mergedTransactions: merged.transactions.length,
  };
}
