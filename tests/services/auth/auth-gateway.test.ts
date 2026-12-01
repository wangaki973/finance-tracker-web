import { describe, expect, it, vi } from "vitest";

import { AuthService, type AuthProvider } from "@/services/auth/auth-gateway";
import { getAuthErrorMessage } from "@/services/auth/auth-errors";

function provider(): AuthProvider {
  return {
    observe: vi.fn(() => () => undefined),
    signIn: vi.fn().mockResolvedValue({ uid: "user-1", email: "user@example.com" }),
    register: vi.fn().mockResolvedValue({ uid: "user-1", email: "user@example.com" }),
    signOut: vi.fn().mockResolvedValue(undefined),
    sendPasswordReset: vi.fn().mockResolvedValue(undefined),
  };
}

describe("认证网关", () => {
  it("登录和注册会清理邮箱首尾空格，但不保存密码", async () => {
    const adapter = provider();
    const service = new AuthService(adapter);

    await expect(service.signIn("  user@example.com  ", "secret-123")).resolves.toEqual({
      uid: "user-1",
      email: "user@example.com",
    });
    await service.register("  user@example.com ", "secret-123");

    expect(adapter.signIn).toHaveBeenCalledWith("user@example.com", "secret-123");
    expect(adapter.register).toHaveBeenCalledWith("user@example.com", "secret-123");
    expect(Object.keys(service)).not.toContain("password");
  });

  it("发送密码重设邮件时清理邮箱", async () => {
    const adapter = provider();
    const service = new AuthService(adapter);
    await service.sendPasswordReset("  user@example.com ");
    expect(adapter.sendPasswordReset).toHaveBeenCalledWith("user@example.com");
  });

  it("空邮箱在调用 Firebase 前被拒绝", async () => {
    const adapter = provider();
    const service = new AuthService(adapter);
    await expect(service.signIn("   ", "secret-123")).rejects.toThrow("auth/invalid-email");
    expect(adapter.signIn).not.toHaveBeenCalled();
  });

  it("超时会返回可识别错误", async () => {
    vi.useFakeTimers();
    const adapter = provider();
    vi.mocked(adapter.signIn).mockImplementation(() => new Promise(() => undefined));
    const service = new AuthService(adapter, 100);
    const pending = service.signIn("user@example.com", "secret-123");
    const assertion = expect(pending).rejects.toThrow("auth/timeout");
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
    vi.useRealTimers();
  });

  it("把常见 Firebase 错误转换为中文", () => {
    expect(getAuthErrorMessage({ code: "auth/invalid-credential" })).toBe("邮箱或密码不正确。");
    expect(getAuthErrorMessage({ code: "auth/network-request-failed" })).toContain("网络");
    expect(getAuthErrorMessage(new Error("auth/timeout"))).toContain("超时");
  });
});
