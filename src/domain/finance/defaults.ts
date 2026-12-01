import type { FinanceLabels, FinanceStateV3, FxRates } from "@/domain/finance/types";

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

export function createEmptyFinanceState(updatedAt: string, deviceId: string): FinanceStateV3 {
  return {
    schemaVersion: 3,
    revision: 0,
    updatedAt,
    updatedBy: deviceId,
    accounts: [],
    transactions: [],
    labels: {
      groups: { ...DEFAULT_LABELS.groups },
      categories: { ...DEFAULT_LABELS.categories },
    },
    fxRates: { ...DEFAULT_FX_RATES },
  };
}
