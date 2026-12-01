import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { AccountV3, FinanceStateV3 } from "@/domain/finance/types";
import { ConflictDialog } from "@/features/conflicts/ConflictDialog";

const LOCAL_TIME = "2026-09-17T08:00:00.000Z";
const CLOUD_TIME = "2026-09-17T09:00:00.000Z";

function account(id: string, balance: number, updatedAt: string): AccountV3 {
  return {
    id,
    name: id,
    balance,
    currency: "CNY",
    group: "liquidity",
    category: "bank",
    updatedAt,
    deletedAt: null,
  };
}

function wallet(side: "local" | "cloud"): FinanceStateV3 {
  const isLocal = side === "local";
  const updatedAt = isLocal ? LOCAL_TIME : CLOUD_TIME;
  return {
    ...createEmptyFinanceState(updatedAt, side),
    revision: isLocal ? 3 : 4,
    accounts: [account(isLocal ? "local-account" : "cloud-account", isLocal ? 10 : 20, updatedAt)],
  };
}

describe("冲突处理界面", () => {
  it("同时展示本地和云端摘要", () => {
    render(
      <ConflictDialog
        open
        local={wallet("local")}
        cloud={wallet("cloud")}
        onDecision={vi.fn()}
        onOpenChange={() => undefined}
      />,
    );
    expect(screen.getByText("本机版本")).toBeInTheDocument();
    expect(screen.getByText("云端版本")).toBeInTheDocument();
    expect(screen.getByText("¥10.00")).toBeInTheDocument();
    expect(screen.getByText("¥20.00")).toBeInTheDocument();
    expect(screen.getByText(/合并后将保留 2 个账户/)).toBeInTheDocument();
  });

  it("当前账户差异和删除记录差异分开显示", () => {
    const local = wallet("local");
    const cloud = wallet("cloud");
    const deleted = account("deleted-account", 1, LOCAL_TIME);
    deleted.deletedAt = LOCAL_TIME;
    local.accounts.push(deleted);

    render(
      <ConflictDialog
        open
        local={local}
        cloud={cloud}
        onDecision={vi.fn()}
        onOpenChange={() => undefined}
      />,
    );

    expect(screen.getByText(/2 个当前账户存在差异/)).toBeInTheDocument();
    expect(screen.getByText(/1 条删除记录存在差异/)).toBeInTheDocument();
  });

  it("合并两边先预览，再把合并结果交给调用方", async () => {
    const onDecision = vi.fn().mockResolvedValue(undefined);
    render(
      <ConflictDialog
        open
        local={wallet("local")}
        cloud={wallet("cloud")}
        onDecision={onDecision}
        onOpenChange={() => undefined}
        now={() => "2026-09-17T10:00:00.000Z"}
        deviceId="device-merge"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "合并两边" }));
    await waitFor(() => expect(onDecision).toHaveBeenCalledOnce());
    expect(onDecision).toHaveBeenCalledWith(
      "merge",
      expect.objectContaining({
        accounts: expect.arrayContaining([
          expect.objectContaining({ id: "local-account" }),
          expect.objectContaining({ id: "cloud-account" }),
        ]),
      }),
    );
  });

  it("覆盖操作需要二次确认，取消时不执行", () => {
    const onDecision = vi.fn();
    const confirm = vi.fn(() => false);
    render(
      <ConflictDialog
        open
        local={wallet("local")}
        cloud={wallet("cloud")}
        onDecision={onDecision}
        onOpenChange={() => undefined}
        confirmReplace={confirm}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "保留本机并覆盖云端" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(onDecision).not.toHaveBeenCalled();
  });

  it("暂不处理不会触发覆盖", async () => {
    const onDecision = vi.fn().mockResolvedValue(undefined);
    render(
      <ConflictDialog
        open
        local={wallet("local")}
        cloud={wallet("cloud")}
        onDecision={onDecision}
        onOpenChange={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "暂不处理" }));
    await waitFor(() => expect(onDecision).toHaveBeenCalledWith("defer", null));
  });
});
