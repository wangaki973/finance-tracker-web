import type {
  AccountCategory,
  AccountV3,
  Currency,
  FinanceGroup,
  FinanceLabels,
  FinanceStateV3,
  FxRates,
  TransactionV3,
} from "@/domain/finance/types";

const CURRENCIES = ["CNY", "USD", "HKD"] as const satisfies readonly Currency[];
const GROUPS = ["liquidity", "income", "investment"] as const satisfies readonly FinanceGroup[];
const CATEGORIES = [
  "bank",
  "alipay",
  "wechat",
  "pdd",
  "douyin",
  "dewu",
  "usd",
  "hkd",
  "cny",
] as const satisfies readonly AccountCategory[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isIsoDate(value: unknown): value is string {
  return isNonBlankString(value) && Number.isFinite(Date.parse(value));
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isOneOf<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === "string" && options.includes(value as T);
}

function hasUniqueIds(items: Array<{ id: string }>) {
  return new Set(items.map((item) => item.id)).size === items.length;
}

function isAccount(value: unknown): value is AccountV3 {
  if (!isRecord(value)) return false;
  return (
    isNonBlankString(value.id) &&
    isNonBlankString(value.name) &&
    isFiniteNumber(value.balance) &&
    isOneOf(value.currency, CURRENCIES) &&
    isOneOf(value.group, GROUPS) &&
    isOneOf(value.category, CATEGORIES) &&
    isIsoDate(value.updatedAt) &&
    (value.deletedAt === null || isIsoDate(value.deletedAt))
  );
}

function isTransaction(value: unknown): value is TransactionV3 {
  if (!isRecord(value)) return false;
  return (
    isNonBlankString(value.id) &&
    isNonBlankString(value.accountId) &&
    isNonBlankString(value.accountName) &&
    isOneOf(value.currency, CURRENCIES) &&
    isFiniteNumber(value.amount) &&
    value.amount !== 0 &&
    isIsoDate(value.createdAt)
  );
}

function isFxRates(value: unknown): value is FxRates {
  if (!isRecord(value)) return false;
  return (
    isFiniteNumber(value.USD_TO_CNY) &&
    value.USD_TO_CNY > 0 &&
    isFiniteNumber(value.HKD_TO_CNY) &&
    value.HKD_TO_CNY > 0
  );
}

function isCompleteStringRecord<T extends string>(
  value: unknown,
  keys: readonly T[],
): value is Record<T, string> {
  if (!isRecord(value)) return false;
  return keys.every((key) => isNonBlankString(value[key]));
}

function isFinanceLabels(value: unknown): value is FinanceLabels {
  if (!isRecord(value)) return false;
  return (
    isCompleteStringRecord(value.groups, GROUPS) &&
    isCompleteStringRecord(value.categories, CATEGORIES)
  );
}

export function isFinanceStateV3(value: unknown): value is FinanceStateV3 {
  if (!isRecord(value)) return false;
  if (value.schemaVersion !== 3) return false;
  if (!Number.isInteger(value.revision) || Number(value.revision) < 0) return false;
  if (!isIsoDate(value.updatedAt) || !isNonBlankString(value.updatedBy)) return false;
  if (!Array.isArray(value.accounts) || !value.accounts.every(isAccount)) return false;
  if (!Array.isArray(value.transactions) || !value.transactions.every(isTransaction)) return false;
  if (!hasUniqueIds(value.accounts) || !hasUniqueIds(value.transactions)) return false;
  return isFinanceLabels(value.labels) && isFxRates(value.fxRates);
}
