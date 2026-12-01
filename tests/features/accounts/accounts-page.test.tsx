import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { AccountV3 } from "@/domain/finance/types";
import { AccountsPage } from "@/features/accounts/AccountsPage";

const NOW = "2026-09-17T08:00:00.000Z";

function account(overrides: Partial<AccountV3> = {}): AccountV3 {
  return {
    id: "bank-1",
    name: "中国银行",
    balance: 684.01,
    currency: "CNY",
    group: "liquidity",
    category: "bank",
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  };
}

function renderPage(accounts: AccountV3[] = [account()]) {
  const actions = {
    onAdd: vi.fn(),
    onDelete: vi.fn(),
    onRename: vi.fn(),
    onChangeBalance: vi.fn(),
  };
  render(
    <AccountsPage
      state={{ ...createEmptyFinanceState(NOW, "device-a"), accounts }}
      group="liquidity"
      {...actions}
    />,
  );
  return actions;
}

describe("账户页面", () => {
  it("保留分类与账户展示，但不显示已删除账户", () => {
    renderPage([
      account(),
      account({ id: "deleted", name: "已删除账户", deletedAt: NOW }),
    ]);

    expect(screen.getByText("银行卡")).toBeInTheDocument();
    expect(screen.getByText("中国银行")).toBeInTheDocument();
    expect(screen.queryByText("已删除账户")).not.toBeInTheDocument();
  });

  it("点击金额完成快捷记账后只提交领域操作", () => {
    const actions = renderPage();
    fireEvent.click(screen.getByText("684.01"));
    fireEvent.change(screen.getByPlaceholderText("+1000 或 -500"), {
      target: { value: "+20" },
    });
    fireEvent.click(screen.getByRole("button", { name: "确认" }));

    expect(actions.onChangeBalance).toHaveBeenCalledWith(
      expect.objectContaining({ id: "bank-1" }),
      20,
    );
  });

  it("新增和删除都通过外部持久化回调执行", () => {
    const actions = renderPage();
    fireEvent.click(screen.getByRole("button", { name: "管理银行卡账户" }));
    fireEvent.change(screen.getByPlaceholderText("账户名称，例如：交通银行"), {
      target: { value: "农业银行" },
    });
    fireEvent.change(screen.getByPlaceholderText("初始金额，例如：1000 或 -500"), {
      target: { value: "185.87" },
    });
    fireEvent.click(screen.getByRole("button", { name: "添加账户" }));
    fireEvent.click(screen.getByRole("button", { name: "删除中国银行" }));

    expect(actions.onAdd).toHaveBeenCalledWith(
      { name: "农业银行", balance: 185.87 },
      { id: "bank", currency: "CNY" },
      "liquidity",
    );
    expect(actions.onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: "bank-1" }));
  });
});
