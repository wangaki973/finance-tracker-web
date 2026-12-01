import type {
  AccountCategory,
  AccountV3,
  Currency,
  FinanceGroup,
  FxRates,
} from "@/domain/finance/types";

export type GroupTotals = Record<FinanceGroup, number>;
type SummaryAccount = Pick<
  AccountV3,
  "balance" | "currency" | "group" | "category"
> & Partial<Pick<AccountV3, "deletedAt">>;
type SummaryState = {
  accounts: SummaryAccount[];
  fxRates: FxRates;
};

export function convertToCny(amount: number, currency: Currency, rates: FxRates) {
  if (currency === "USD") return amount * rates.USD_TO_CNY;
  if (currency === "HKD") return amount * rates.HKD_TO_CNY;
  return amount;
}

export function getCategoryTotal(
  state: SummaryState,
  group: FinanceGroup,
  category: AccountCategory,
) {
  return state.accounts.reduce((total, account) => {
    if (account.deletedAt || account.group !== group || account.category !== category) {
      return total;
    }
    return total + account.balance;
  }, 0);
}

export function getGroupTotals(state: SummaryState): GroupTotals {
  return state.accounts.reduce<GroupTotals>(
    (totals, account) => {
      if (!account.deletedAt) {
        totals[account.group] += convertToCny(account.balance, account.currency, state.fxRates);
      }
      return totals;
    },
    { liquidity: 0, income: 0, investment: 0 },
  );
}

export function getTotalAssets(state: SummaryState) {
  const totals = getGroupTotals(state);
  return totals.liquidity + totals.income + totals.investment;
}
