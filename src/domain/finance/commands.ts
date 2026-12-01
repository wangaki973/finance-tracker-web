import type { AccountV3, FinanceStateV3, FxRates } from "@/domain/finance/types";

export type FinanceCommandContext = {
  now: string;
  deviceId: string;
  createId: () => string;
};

export type NewAccount = Pick<AccountV3, "name" | "balance" | "currency" | "group" | "category">;

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function touchState(
  state: FinanceStateV3,
  context: FinanceCommandContext,
  changes: Partial<Pick<FinanceStateV3, "accounts" | "transactions">>,
): FinanceStateV3 {
  return {
    ...state,
    ...changes,
    updatedAt: context.now,
    updatedBy: context.deviceId,
  };
}

export function addAccount(
  state: FinanceStateV3,
  account: NewAccount,
  context: FinanceCommandContext,
): FinanceStateV3 {
  const name = account.name.trim();
  if (!name || !Number.isFinite(account.balance)) return state;

  const id = context.createId().trim();
  if (!id || state.accounts.some((item) => item.id === id)) return state;

  const nextAccount: AccountV3 = {
    ...account,
    id,
    name,
    balance: roundMoney(account.balance),
    updatedAt: context.now,
    deletedAt: null,
  };

  return touchState(state, context, {
    accounts: [...state.accounts, nextAccount],
  });
}

export function renameAccount(
  state: FinanceStateV3,
  accountId: string,
  name: string,
  context: FinanceCommandContext,
): FinanceStateV3 {
  const nextName = name.trim();
  if (!nextName) return state;

  const account = state.accounts.find((item) => item.id === accountId && item.deletedAt === null);
  if (!account || account.name === nextName) return state;

  return touchState(state, context, {
    accounts: state.accounts.map((item) =>
      item.id === accountId ? { ...item, name: nextName, updatedAt: context.now } : item,
    ),
  });
}

export function deleteAccount(
  state: FinanceStateV3,
  accountId: string,
  context: FinanceCommandContext,
): FinanceStateV3 {
  const account = state.accounts.find((item) => item.id === accountId && item.deletedAt === null);
  if (!account) return state;

  return touchState(state, context, {
    accounts: state.accounts.map((item) =>
      item.id === accountId
        ? { ...item, updatedAt: context.now, deletedAt: context.now }
        : item,
    ),
  });
}

export function changeAccountBalance(
  state: FinanceStateV3,
  accountId: string,
  amount: number,
  context: FinanceCommandContext,
): FinanceStateV3 {
  if (!Number.isFinite(amount)) return state;
  const normalizedAmount = roundMoney(amount);
  if (normalizedAmount === 0) return state;

  const account = state.accounts.find((item) => item.id === accountId && item.deletedAt === null);
  if (!account) return state;

  const transactionId = context.createId().trim();
  if (!transactionId || state.transactions.some((item) => item.id === transactionId)) return state;

  return touchState(state, context, {
    accounts: state.accounts.map((item) =>
      item.id === accountId
        ? {
            ...item,
            balance: roundMoney(item.balance + normalizedAmount),
            updatedAt: context.now,
          }
        : item,
    ),
    transactions: [
      {
        id: transactionId,
        accountId: account.id,
        accountName: account.name,
        currency: account.currency,
        amount: normalizedAmount,
        createdAt: context.now,
      },
      ...state.transactions,
    ],
  });
}

export function setAccountBalance(
  state: FinanceStateV3,
  accountId: string,
  balance: number,
  context: FinanceCommandContext,
): FinanceStateV3 {
  if (!Number.isFinite(balance)) return state;
  const account = state.accounts.find((item) => item.id === accountId && item.deletedAt === null);
  if (!account) return state;

  const targetBalance = roundMoney(balance);
  return changeAccountBalance(
    state,
    accountId,
    roundMoney(targetBalance - account.balance),
    context,
  );
}

export function updateFxRates(
  state: FinanceStateV3,
  rates: FxRates,
  context: FinanceCommandContext,
): FinanceStateV3 {
  if (
    !Number.isFinite(rates.USD_TO_CNY) ||
    !Number.isFinite(rates.HKD_TO_CNY) ||
    rates.USD_TO_CNY <= 0 ||
    rates.HKD_TO_CNY <= 0
  ) {
    return state;
  }
  if (
    state.fxRates.USD_TO_CNY === rates.USD_TO_CNY &&
    state.fxRates.HKD_TO_CNY === rates.HKD_TO_CNY
  ) {
    return state;
  }
  return {
    ...state,
    fxRates: { ...rates },
    updatedAt: context.now,
    updatedBy: context.deviceId,
  };
}
