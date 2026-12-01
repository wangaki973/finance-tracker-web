import { AccountQuickEntry } from "@/components/account-quick-entry";
import { AddAccountDialog } from "@/components/add-account-dialog";
import { EditTitleDialog } from "@/components/edit-title-dialog";
import type {
  AccountCategory,
  AccountV3,
  Currency,
} from "@/domain/finance/types";

export type ManagedCategory = {
  id: AccountCategory;
  currency: Currency;
};

type AccountEditorProps = {
  category: ManagedCategory | null;
  categoryTitle: string;
  categoryAccounts: AccountV3[];
  amountAccount: AccountV3 | null;
  nameAccount: AccountV3 | null;
  onCloseCategory: () => void;
  onCloseAmount: () => void;
  onCloseName: () => void;
  onAdd: (payload: { name: string; balance: number }, category: ManagedCategory) => void;
  onDelete: (account: AccountV3) => void;
  onRename: (account: AccountV3, name: string) => void;
  onChangeBalance: (account: AccountV3, amount: number) => void;
};

export function AccountEditor({
  category,
  categoryTitle,
  categoryAccounts,
  amountAccount,
  nameAccount,
  onCloseCategory,
  onCloseAmount,
  onCloseName,
  onAdd,
  onDelete,
  onRename,
  onChangeBalance,
}: AccountEditorProps) {
  return (
    <>
      <AccountQuickEntry
        account={amountAccount}
        open={Boolean(amountAccount)}
        onOpenChange={(open) => !open && onCloseAmount()}
        onConfirm={(amount) => amountAccount && onChangeBalance(amountAccount, amount)}
      />

      <EditTitleDialog
        open={Boolean(nameAccount)}
        title="修改账户名称"
        description="输入新的账户名称，余额和历史记录不会改变。"
        initialValue={nameAccount?.name ?? ""}
        onOpenChange={(open) => !open && onCloseName()}
        onSave={(name) => nameAccount && onRename(nameAccount, name)}
      />

      <AddAccountDialog
        open={Boolean(category)}
        categoryTitle={categoryTitle}
        currencyLabel={category?.currency ?? "CNY"}
        accounts={categoryAccounts}
        onOpenChange={(open) => !open && onCloseCategory()}
        onSave={(payload) => category && onAdd(payload, category)}
        onDelete={onDelete}
      />
    </>
  );
}
