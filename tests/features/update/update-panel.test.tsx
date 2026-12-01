import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { UpdatePanel } from "@/features/update/UpdatePanel";
import type { AppRelease } from "@/services/update/update-types";

const RELEASE: AppRelease = {
  versionName: "2.0.1",
  versionCode: 8,
  minimumVersionCode: 7,
  apkUrl: "https://example.com/app.apk",
  sha256: "a".repeat(64),
  notes: ["改进更新流程"],
};

function gateway() {
  return {
    getCurrentVersion: vi.fn().mockResolvedValue({ platform: "android", versionName: "2.0.0", versionCode: 7 }),
    download: vi.fn().mockResolvedValue({ path: "/cache/app.apk", sha256: RELEASE.sha256 }),
    observeDownload: vi.fn().mockImplementation(async (listener) => {
      listener({ downloadedBytes: 50, totalBytes: 100 });
      return { remove: vi.fn().mockResolvedValue(undefined) };
    }),
    requestInstall: vi.fn().mockResolvedValue({ status: "opened" as const }),
  };
}

describe("Android 更新面板", () => {
  it("电脑网页完全隐藏 APK 更新操作", () => {
    render(<UpdatePanel platform="web" />);
    expect(screen.queryByRole("button", { name: "检查更新" })).not.toBeInTheDocument();
    expect(screen.queryByText("App 更新")).not.toBeInTheDocument();
  });

  it("没有新版本时明确提示已是最新版", async () => {
    const native = gateway();
    render(
      <UpdatePanel
        platform="android"
        gateway={native}
        manifests={{ fetchManifest: vi.fn().mockResolvedValue({ ...RELEASE, versionCode: 7, versionName: "2.0.0" }) }}
      />,
    );
    await screen.findByText("当前版本：2.0.0（7）");
    fireEvent.click(screen.getByRole("button", { name: "检查更新" }));
    expect(await screen.findByText("已是最新版。")).toBeInTheDocument();
  });

  it("由用户确认下载，显示进度，校验后再打开安装页", async () => {
    const native = gateway();
    const confirmAction = vi.fn().mockReturnValue(true);
    render(
      <UpdatePanel
        platform="android"
        gateway={native}
        manifests={{ fetchManifest: vi.fn().mockResolvedValue(RELEASE) }}
        confirmAction={confirmAction}
      />,
    );
    await screen.findByText("当前版本：2.0.0（7）");
    fireEvent.click(screen.getByRole("button", { name: "检查更新" }));
    expect(await screen.findByText("发现 2.0.1 版本")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "下载并校验 APK" }));
    expect(await screen.findByText("下载进度：50%")).toBeInTheDocument();
    expect(await screen.findByText(/SHA-256 校验通过/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "打开系统安装页" }));

    await waitFor(() => expect(native.requestInstall).toHaveBeenCalledOnce());
    expect(confirmAction).toHaveBeenCalledTimes(2);
    expect(screen.getByText("已打开安卓系统安装确认页。")).toBeInTheDocument();
  });

  it("下载失败时不显示安装按钮", async () => {
    const native = gateway();
    native.download.mockRejectedValue(new Error("sha mismatch"));
    render(
      <UpdatePanel
        platform="android"
        gateway={native}
        manifests={{ fetchManifest: vi.fn().mockResolvedValue(RELEASE) }}
        confirmAction={() => true}
      />,
    );
    await screen.findByText("当前版本：2.0.0（7）");
    fireEvent.click(screen.getByRole("button", { name: "检查更新" }));
    fireEvent.click(await screen.findByRole("button", { name: "下载并校验 APK" }));
    expect(await screen.findByText(/当前 App 和财务数据没有改变/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "打开系统安装页" })).not.toBeInTheDocument();
  });
});
