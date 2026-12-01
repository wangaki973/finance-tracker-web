import { describe, expect, it, vi } from "vitest";

import { parseReleaseManifest, UpdateService } from "@/services/update/update-service";
import type { AppRelease, ReleaseManifestClient } from "@/services/update/update-types";

const RELEASE: AppRelease = {
  versionName: "2.0.1",
  versionCode: 8,
  minimumVersionCode: 7,
  apkUrl: "https://github.com/example/finance/releases/download/v2.0.1/my-wallet.apk",
  sha256: "a".repeat(64),
  notes: ["修复同步问题"],
};

function client(value: unknown = RELEASE): ReleaseManifestClient {
  return { fetchManifest: vi.fn().mockResolvedValue(value) };
}

describe("版本清单服务", () => {
  it("校验并规范化合法清单", () => {
    expect(parseReleaseManifest({ ...RELEASE, sha256: "A".repeat(64) })).toEqual(RELEASE);
  });

  it.each([
    null,
    { ...RELEASE, versionCode: 0 },
    { ...RELEASE, minimumVersionCode: 9 },
    { ...RELEASE, apkUrl: "http://example.com/app.apk" },
    { ...RELEASE, sha256: "short" },
    { ...RELEASE, notes: [""] },
  ])("拒绝格式错误的清单且不产生可下载版本", async (invalid) => {
    const result = await new UpdateService(client(invalid)).check({
      platform: "android",
      versionCode: 7,
      versionName: "2.0.0",
    });
    expect(result.status).toBe("error");
  });

  it("versionCode 没有增加时明确返回已是最新版", async () => {
    const result = await new UpdateService(client()).check({
      platform: "android",
      versionCode: 8,
      versionName: "2.0.1",
    });
    expect(result.status).toBe("up-to-date");
  });

  it("识别可选更新和低于最低版本的必要更新", async () => {
    const service = new UpdateService(client());
    await expect(service.check({ platform: "android", versionCode: 7, versionName: "2.0.0" }))
      .resolves.toMatchObject({ status: "available", required: false });
    await expect(service.check({ platform: "android", versionCode: 6, versionName: "1.5" }))
      .resolves.toMatchObject({ status: "available", required: true });
  });

  it("普通网页返回不支持，不请求版本清单", async () => {
    const manifests = client();
    const result = await new UpdateService(manifests).check({
      platform: "web",
      versionCode: 0,
      versionName: "web",
    });
    expect(result).toEqual({ status: "unsupported", message: "电脑网页不支持 APK 更新。" });
    expect(manifests.fetchManifest).not.toHaveBeenCalled();
  });

  it("网络错误不会被当作有新版本", async () => {
    const manifests = { fetchManifest: vi.fn().mockRejectedValue(new Error("offline")) };
    await expect(
      new UpdateService(manifests).check({ platform: "android", versionCode: 7, versionName: "2.0.0" }),
    ).resolves.toEqual({ status: "error", message: "暂时无法获取版本信息，请稍后重试。" });
  });
});
