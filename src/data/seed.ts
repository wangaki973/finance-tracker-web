import type { Account, Transaction } from "@/lib/storage";

export const seedAccounts: Account[] = [
  { id: "icbc", name: "工商银行", balance: 18650.23, currency: "CNY", group: "liquidity", category: "bank" },
  { id: "cmb", name: "招商银行", balance: 35800.0, currency: "CNY", group: "liquidity", category: "bank" },
  { id: "yuebao", name: "支付宝余额宝", balance: 12240.67, currency: "CNY", group: "liquidity", category: "alipay" },
  { id: "fund", name: "基金账户", balance: 45680.1, currency: "CNY", group: "investment", category: "cny" },
  { id: "stock", name: "股票账户", balance: 102300.5, currency: "CNY", group: "investment", category: "cny" },
];

export const seedTransactions: Transaction[] = [
  {
    id: "txn-1",
    accountId: "cmb",
    accountName: "招商银行",
    currency: "CNY",
    amount: 1000,
    createdAt: new Date().toISOString(),
  },
  {
    id: "txn-2",
    accountId: "yuebao",
    accountName: "支付宝余额宝",
    currency: "CNY",
    amount: -150,
    createdAt: new Date().toISOString(),
  },
];
