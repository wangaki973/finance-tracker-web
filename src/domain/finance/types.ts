export type Currency = "CNY" | "USD" | "HKD";

export type FinanceGroup = "liquidity" | "income" | "investment";

export type AccountCategory =
  | "bank"
  | "alipay"
  | "wechat"
  | "pdd"
  | "douyin"
  | "dewu"
  | "usd"
  | "hkd"
  | "cny";

export type AccountV3 = {
  id: string;
  name: string;
  balance: number;
  currency: Currency;
  group: FinanceGroup;
  category: AccountCategory;
  updatedAt: string;
  deletedAt: string | null;
};

export type TransactionV3 = {
  id: string;
  accountId: string;
  accountName: string;
  currency: Currency;
  amount: number;
  createdAt: string;
};

export type FxRates = {
  USD_TO_CNY: number;
  HKD_TO_CNY: number;
};

export type FinanceLabels = {
  groups: Record<FinanceGroup, string>;
  categories: Record<AccountCategory, string>;
};

export type FinanceStateV3 = {
  schemaVersion: 3;
  revision: number;
  updatedAt: string;
  updatedBy: string;
  accounts: AccountV3[];
  transactions: TransactionV3[];
  labels: FinanceLabels;
  fxRates: FxRates;
};

export type SyncMeta = {
  deviceId: string;
  baseRevision: number | null;
  localDirty: boolean;
  lastSyncedAt: string | null;
};
