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

export type Account = {
  id: string;
  name: string;
  balance: number;
  currency: Currency;
  group: FinanceGroup;
  category: AccountCategory;
};

export type Transaction = {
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

export type FinanceState = {
  accounts: Account[];
  transactions: Transaction[];
  labels: FinanceLabels;
  fxRates: FxRates;
  updatedAt: string;
};

export const DEFAULT_FX_RATES: FxRates = {
  USD_TO_CNY: 6.8,
  HKD_TO_CNY: 0.86,
};

export const DEFAULT_LABELS: FinanceLabels = {
  groups: {
    liquidity: "流动资金",
    income: "赚钱",
    investment: "理财",
  },
  categories: {
    bank: "银行卡",
    alipay: "支付宝",
    wechat: "微信",
    pdd: "拼多多",
    douyin: "抖音",
    dewu: "得物",
    usd: "美元",
    hkd: "港币",
    cny: "人民币",
  },
};

const STORAGE_KEY = "finance-tracker::wallet-v2";

// 初始安装包不内置任何真实财务数据；登录后从用户自己的云端账户读取。
const DEFAULT_ACCOUNTS: Account[] = [];

function nowIso() {
  return new Date().toISOString();
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createDefaultFinanceState(): FinanceState {
  return {
    accounts: DEFAULT_ACCOUNTS.map((account) => ({ ...account })),
    transactions: [],
    labels: {
      groups: { ...DEFAULT_LABELS.groups },
      categories: { ...DEFAULT_LABELS.categories },
    },
    fxRates: { ...DEFAULT_FX_RATES },
    updatedAt: nowIso(),
  };
}

function isFinanceState(value: unknown): value is FinanceState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<FinanceState>;
  return Array.isArray(candidate.accounts) && Array.isArray(candidate.transactions);
}

export function hasStoredFinanceState() {
  return window.localStorage.getItem(STORAGE_KEY) !== null;
}

export function normalizeFinanceState(value: unknown): FinanceState | null {
  if (!isFinanceState(value)) return null;
  return {
    ...createDefaultFinanceState(),
    ...value,
    labels: value.labels ?? DEFAULT_LABELS,
    fxRates: value.fxRates ?? DEFAULT_FX_RATES,
  };
}

export function loadFinanceState(): FinanceState {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return createDefaultFinanceState();

  try {
    const parsed = JSON.parse(raw) as unknown;
    return normalizeFinanceState(parsed) ?? createDefaultFinanceState();
  } catch {
    return createDefaultFinanceState();
  }
}

export function saveFinanceState(state: FinanceState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function updateAccountBalance(
  state: FinanceState,
  accountId: string,
  amount: number,
): FinanceState {
  const account = state.accounts.find((item) => item.id === accountId);
  if (!account) return state;

  const updatedAt = nowIso();
  return {
    ...state,
    accounts: state.accounts.map((item) =>
      item.id === accountId
        ? { ...item, balance: Number((item.balance + amount).toFixed(2)) }
        : item,
    ),
    transactions: [
      {
        id: createId(),
        accountId,
        accountName: account.name,
        currency: account.currency,
        amount,
        createdAt: updatedAt,
      },
      ...state.transactions,
    ],
    updatedAt,
  };
}

export function renameAccount(state: FinanceState, accountId: string, name: string): FinanceState {
  return {
    ...state,
    accounts: state.accounts.map((account) =>
      account.id === accountId ? { ...account, name } : account,
    ),
    updatedAt: nowIso(),
  };
}

export function addAccount(
  state: FinanceState,
  payload: Omit<Account, "id">,
): FinanceState {
  return {
    ...state,
    accounts: [...state.accounts, { id: createId(), ...payload }],
    updatedAt: nowIso(),
  };
}

export function deleteAccount(state: FinanceState, accountId: string): FinanceState {
  return {
    ...state,
    accounts: state.accounts.filter((account) => account.id !== accountId),
    updatedAt: nowIso(),
  };
}

export function updateFxRates(state: FinanceState, fxRates: FxRates): FinanceState {
  return {
    ...state,
    fxRates,
    updatedAt: nowIso(),
  };
}

export function convertToCny(value: number, currency: Currency, rates: FxRates) {
  if (currency === "USD") return value * rates.USD_TO_CNY;
  if (currency === "HKD") return value * rates.HKD_TO_CNY;
  return value;
}
