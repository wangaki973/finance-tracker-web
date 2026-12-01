import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SummaryCard } from "@/features/summary/SummaryCard";

describe("总资产卡片", () => {
  it("显示折算后的总资产并提供隐藏按钮", () => {
    const onToggle = vi.fn();
    render(<SummaryCard totalAssets={88090.56} hidden={false} onToggle={onToggle} />);

    expect(screen.getByText("¥88,090.56")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "隐藏总资产" });
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("隐藏时不把真实金额留在页面文本中", () => {
    render(<SummaryCard totalAssets={88090.56} hidden onToggle={() => undefined} />);

    expect(screen.getByText("¥••••••")).toBeInTheDocument();
    expect(screen.queryByText("¥88,090.56")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "显示总资产" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
