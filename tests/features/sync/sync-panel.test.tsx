import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SyncPanel } from "@/features/sync/SyncPanel";

describe("同步操作面板", () => {
  it("显示方向明确的上传与下载操作", () => {
    const onUpload = vi.fn();
    const onDownload = vi.fn();
    render(
      <SyncPanel
        email="user@example.com"
        status="local-dirty"
        localUpdatedAt="2026-09-17T08:00:00.000Z"
        cloudUpdatedAt="2026-09-17T07:00:00.000Z"
        onUpload={onUpload}
        onDownload={onDownload}
        onLogout={() => undefined}
      />,
    );

    expect(screen.queryByRole("button", { name: "同步" })).not.toBeInTheDocument();
    const upload = screen.getByRole("button", { name: "上传本机数据到云端" });
    const download = screen.getByRole("button", { name: "从云端下载到本机" });
    fireEvent.click(upload);
    fireEvent.click(download);
    expect(onUpload).toHaveBeenCalledOnce();
    expect(onDownload).toHaveBeenCalledOnce();
    expect(upload).toHaveAttribute("data-recommended", "true");
  });

  it("云端有新版时突出下载按钮并显示两侧更新时间", () => {
    render(
      <SyncPanel
        email="user@example.com"
        status="cloud-newer"
        localUpdatedAt="2026-09-17T08:00:00.000Z"
        cloudUpdatedAt="2026-09-17T09:00:00.000Z"
        onUpload={() => undefined}
        onDownload={() => undefined}
        onLogout={() => undefined}
      />,
    );

    expect(screen.getByText(/本机更新：/)).toBeInTheDocument();
    expect(screen.getByText(/云端更新：/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "从云端下载到本机" })).toHaveAttribute(
      "data-recommended",
      "true",
    );
  });

  it("操作未接入时禁用按钮，避免伪装成可用", () => {
    render(
      <SyncPanel
        email="user@example.com"
        status="clean"
        localUpdatedAt={null}
        cloudUpdatedAt={null}
        onLogout={() => undefined}
      />,
    );
    expect(screen.getByRole("button", { name: "上传本机数据到云端" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "从云端下载到本机" })).toBeDisabled();
  });
});
