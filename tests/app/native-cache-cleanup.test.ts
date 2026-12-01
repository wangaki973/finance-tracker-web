import { describe, expect, it, vi } from "vitest";

import { cleanLegacyNativeWebCache } from "@/app/native-cache-cleanup";

describe("Android 遗留网页缓存清理", () => {
  it("Android 会注销遗留 Service Worker 并删除钱包页面缓存", async () => {
    const unregister = vi.fn().mockResolvedValue(true);
    const deleteCache = vi.fn().mockResolvedValue(true);

    const result = await cleanLegacyNativeWebCache("android", {
      serviceWorker: {
        getRegistrations: vi.fn().mockResolvedValue([{ unregister }]),
      },
      cacheStorage: {
        keys: vi.fn().mockResolvedValue(["finance-tracker-v1", "finance-tracker-shell-v4", "other-cache"]),
        delete: deleteCache,
      },
    });

    expect(result).toEqual({ registrationsRemoved: 1, cachesRemoved: 2 });
    expect(unregister).toHaveBeenCalledOnce();
    expect(deleteCache).toHaveBeenCalledWith("finance-tracker-v1");
    expect(deleteCache).toHaveBeenCalledWith("finance-tracker-shell-v4");
    expect(deleteCache).not.toHaveBeenCalledWith("other-cache");
  });

  it("普通网页不清理 Service Worker 或缓存", async () => {
    const getRegistrations = vi.fn();
    const keys = vi.fn();

    const result = await cleanLegacyNativeWebCache("web", {
      serviceWorker: { getRegistrations },
      cacheStorage: { keys, delete: vi.fn() },
    });

    expect(result).toEqual({ registrationsRemoved: 0, cachesRemoved: 0 });
    expect(getRegistrations).not.toHaveBeenCalled();
    expect(keys).not.toHaveBeenCalled();
  });

  it("不支持缓存接口时安全跳过，不影响 App 启动", async () => {
    await expect(cleanLegacyNativeWebCache("android", {})).resolves.toEqual({
      registrationsRemoved: 0,
      cachesRemoved: 0,
    });
  });
});
