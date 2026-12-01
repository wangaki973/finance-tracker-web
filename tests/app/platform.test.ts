import { describe, expect, it } from "vitest";

import {
  getRuntimePlatform,
  shouldRegisterServiceWorker,
  supportsApkUpdates,
  type PlatformReader,
} from "@/app/platform";

function reader(platform: string, native: boolean): PlatformReader {
  return { getPlatform: () => platform, isNativePlatform: () => native };
}

describe("运行平台隔离", () => {
  it("普通浏览器注册 Service Worker，但不支持 APK 更新", () => {
    const platform = getRuntimePlatform(reader("web", false));
    expect(platform).toBe("web");
    expect(shouldRegisterServiceWorker(platform)).toBe(true);
    expect(supportsApkUpdates(platform)).toBe(false);
  });

  it("Android 原生壳不注册 Service Worker，只允许 APK 更新能力", () => {
    const platform = getRuntimePlatform(reader("android", true));
    expect(platform).toBe("android");
    expect(shouldRegisterServiceWorker(platform)).toBe(false);
    expect(supportsApkUpdates(platform)).toBe(true);
  });

  it("iOS 原生壳不注册 Service Worker，也不提供 APK 更新", () => {
    const platform = getRuntimePlatform(reader("ios", true));
    expect(platform).toBe("ios");
    expect(shouldRegisterServiceWorker(platform)).toBe(false);
    expect(supportsApkUpdates(platform)).toBe(false);
  });
});
