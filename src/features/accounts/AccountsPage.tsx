import { useState } from "react";

import { AccountCard } from "@/components/account-card";
import type {
  AccountCategory,
  AccountV3,
  Currency,
  FinanceGroup,
  FinanceStateV3,
} from "@/domain/finance/types";
import { getCategoryTotal } from "@/domain/summary/summary";
import { AccountEditor, type ManagedCategory } from "@/features/accounts/AccountEditor";
import { formatCurrency } from "@/lib/utils";

type CategoryDefinition = { id: AccountCategory; currency: Currency };

export const GROUP_CATEGORIES: Record<FinanceGroup, CategoryDefinition[]> = {
  liquidity: [
    { id: "bank", currency: "CNY" },
    { id: "alipay", currency: "CNY" },
    { id: "wechat", currency: "CNY" },
  ],
  income: [
    { id: "pdd", currency: "CNY" },
    { id: "douyin", currency: "CNY" },
    { id: "dewu", currency: "CNY" },
  ],
  investment: [
    { id: "usd", currency: "USD" },
    { id: "hkd", currency: "HKD" },
    { id: "cny", currency: "CNY" },
  ],
};

type AccountsPageProps = {
  state: FinanceStateV3;
  group: FinanceGroup;
  onAdd: (
    payload: { name: string; balance: number },
    category: ManagedCategory,
    group: FinanceGroup,
  ) => void;
  onDelete: (account: AccountV3) => void;
  onRename: (account: AccountV3, name: string) => void;
  onChangeBalance: (account: AccountV3, amount: number) => void;
};

export function AccountsPage({
  state,
  group,
  onAdd,
  onDelete,
  onRename,
  onChangeBalance,
}: AccountsPageProps) {
  const [amountAccount, setAmountAccount] = useState<AccountV3 | null>(null);
  const [nameAccount, setNameAccount] = useState<AccountV3 | null>(null);
  const [category, setCategory] = useState<ManagedCategory | null>(null);
  const activeAccounts = state.accounts.filter((account) => account.deletedAt === null);
  const categoryAccounts = category
    ? activeAccounts.filter((account) => account.group === group && account.category === category.id)
    : [];

  return (
    <>
      <div className="category-stack">
        {GROUP_CATEGORIES[group].map((definition) => {
          const accounts = activeAccounts.filter(
            (account) => account.group === group && account.category === definition.id,
          );
          return (
            <section key={definition.id} className="account-section">
              <div className="account-section-heading">
                <h2>{state.labels.categories[definition.id]}</h2>
                <div className="account-section-total">
                  <strong>
                    {formatCurrency(
                      getCategoryTotal(state, group, definition.id),
                      definition.currency,
                    )}
                  </strong>
                  <button
                    type="button"
                    aria-label={`管理${state.labels.categories[definition.id]}账户`}
                    onClick={() => setCategory(definition)}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="account-grid">
                {accounts.map((account) => (
                  <AccountCard
                    key={account.id}
                    account={account}
                    onEditName={setNameAccount}
                    onEditAmount={setAmountAccount}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <AccountEditor
        category={category}
        categoryTitle={category ? state.labels.categories[category.id] : ""}
        categoryAccounts={categoryAccounts}
        amountAccount={amountAccount}
        nameAccount={nameAccount}
        onCloseCategory={() => setCategory(null)}
        onCloseAmount={() => setAmountAccount(null)}
        onCloseName={() => setNameAccount(null)}
        onAdd={(payload, selectedCategory) => onAdd(payload, selectedCategory, group)}
        onDelete={onDelete}
        onRename={onRename}
        onChangeBalance={onChangeBalance}
      />
    </>
  );
}
