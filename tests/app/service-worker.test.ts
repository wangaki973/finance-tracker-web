import { readFile } from "node:fs/promises";
import vm from "node:vm";

import { beforeEach, describe, expect, it, vi } from "vitest";

type FetchHandler = (event: {
  request: { method: string; mode: string; url: string };
  respondWith(value: Promise<unknown>): void;
}) => void;

describe("网页 Service Worker 缓存策略", () => {
  let fetchHandler: FetchHandler;
  let fetchMock: ReturnType<typeof vi.fn>;
  let cacheMatch: ReturnType<typeof vi.fn>;
  let cachePut: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    const listeners = new Map<string, (event: never) => void>();
    fetchMock = vi.fn();
    cacheMatch = vi.fn();
    cachePut = vi.fn().mockResolvedValue(undefined);
    const source = await readFile("public/sw.js", "utf8");
    const context = {
      URL,
      Promise,
      fetch: fetchMock,
      caches: {
        match: cacheMatch,
        open: vi.fn().mockResolvedValue({ addAll: vi.fn(), put: cachePut }),
        keys: vi.fn().mockResolvedValue([]),
        delete: vi.fn(),
      },
      self: {
        registration: { scope: "https://example.com/finance-tracker-web/" },
        location: { origin: "https://example.com" },
        clients: { claim: vi.fn() },
        skipWaiting: vi.fn(),
        addEventListener: (name: string, handler: (event: never) => void) => {
          listeners.set(name, handler);
        },
      },
    };
    vm.runInNewContext(source, context);
    fetchHandler = listeners.get("fetch") as FetchHandler;
  });

  it("导航请求联网优先，成功后更新离线入口", async () => {
    const response = { ok: true, clone: vi.fn(() => ({ cached: true })) };
    fetchMock.mockResolvedValue(response);
    let result: Promise<unknown> | undefined;
    fetchHandler({
      request: { method: "GET", mode: "navigate", url: "https://example.com/finance-tracker-web/" },
      respondWith: (value) => { result = value; },
    });

    await expect(result).resolves.toBe(response);
    expect(fetchMock).toHaveBeenCalledWith(expect.anything(), { cache: "no-store" });
    await vi.waitFor(() => expect(cachePut).toHaveBeenCalled());
  });

  it("导航断网时回退到最近一次缓存入口", async () => {
    const cached = { offline: true };
    fetchMock.mockRejectedValue(new Error("offline"));
    cacheMatch.mockResolvedValue(cached);
    let result: Promise<unknown> | undefined;
    fetchHandler({
      request: { method: "GET", mode: "navigate", url: "https://example.com/finance-tracker-web/" },
      respondWith: (value) => { result = value; },
    });

    await expect(result).resolves.toBe(cached);
  });

  it("带哈希资源缓存优先，已有缓存时不访问网络", async () => {
    const cached = { asset: true };
    cacheMatch.mockResolvedValue(cached);
    let result: Promise<unknown> | undefined;
    fetchHandler({
      request: {
        method: "GET",
        mode: "cors",
        url: "https://example.com/finance-tracker-web/assets/index-ABC123.js",
      },
      respondWith: (value) => { result = value; },
    });

    await expect(result).resolves.toBe(cached);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
