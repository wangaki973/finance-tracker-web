import { describe, expect, it, vi } from "vitest";

import { AuthSessionBootstrap } from "@/services/auth/session-bootstrap";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("认证会话初始化", () => {
  it("持久化初始化完成后才注册认证监听器", async () => {
    const initialization = deferred();
    const register = vi.fn(() => vi.fn());
    const bootstrap = new AuthSessionBootstrap(() => initialization.promise);

    bootstrap.subscribe(register);
    await Promise.resolve();
    expect(register).not.toHaveBeenCalled();

    initialization.resolve();
    await bootstrap.ready();
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("持久化初始化失败时捕获错误并继续恢复当前会话", async () => {
    const failure = new Error("persistence unavailable");
    const onInitializationError = vi.fn();
    const register = vi.fn(() => vi.fn());
    const bootstrap = new AuthSessionBootstrap(
      () => Promise.reject(failure),
      onInitializationError,
    );

    bootstrap.subscribe(register);
    await expect(bootstrap.ready()).resolves.toBeUndefined();
    expect(onInitializationError).toHaveBeenCalledWith(failure);
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("初始化完成前取消订阅不会再注册监听器", async () => {
    const initialization = deferred();
    const register = vi.fn(() => vi.fn());
    const bootstrap = new AuthSessionBootstrap(() => initialization.promise);

    const unsubscribe = bootstrap.subscribe(register);
    unsubscribe();
    initialization.resolve();
    await bootstrap.ready();

    expect(register).not.toHaveBeenCalled();
  });

  it("认证操作等待持久化初始化完成", async () => {
    const initialization = deferred();
    const operation = vi.fn().mockResolvedValue("done");
    const bootstrap = new AuthSessionBootstrap(() => initialization.promise);

    const pending = bootstrap.run(operation);
    await Promise.resolve();
    expect(operation).not.toHaveBeenCalled();

    initialization.resolve();
    await expect(pending).resolves.toBe("done");
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
