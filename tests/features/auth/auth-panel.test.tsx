import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthPanel, type AuthActions } from "@/features/auth/AuthPanel";

function actions(): AuthActions {
  return {
    signIn: vi.fn().mockResolvedValue({ uid: "user-1", email: "user@example.com" }),
    register: vi.fn().mockResolvedValue({ uid: "user-1", email: "user@example.com" }),
    sendPasswordReset: vi.fn().mockResolvedValue(undefined),
  };
}

function fillForm(email = "user@example.com", password = "secret-123") {
  fireEvent.change(screen.getByPlaceholderText("邮箱"), { target: { value: email } });
  fireEvent.change(screen.getByPlaceholderText("密码（至少 6 位）"), {
    target: { value: password },
  });
}

describe("账号面板", () => {
  it("提交登录但不直接处理钱包数据", async () => {
    const service = actions();
    render(<AuthPanel service={service} />);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "登录" }));

    await waitFor(() => expect(service.signIn).toHaveBeenCalledWith("user@example.com", "secret-123"));
  });

  it("发送重设邮件并提示检查收件箱和垃圾邮件", async () => {
    const service = actions();
    render(<AuthPanel service={service} />);
    fireEvent.change(screen.getByPlaceholderText("邮箱"), {
      target: { value: "user@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "忘记密码" }));

    await waitFor(() => expect(service.sendPasswordReset).toHaveBeenCalledWith("user@example.com"));
    expect(screen.getByText(/重设邮件已发送/)).toHaveTextContent("垃圾邮件");
  });

  it("显示中文认证错误", async () => {
    const service = actions();
    vi.mocked(service.signIn).mockRejectedValue({ code: "auth/invalid-credential" });
    render(<AuthPanel service={service} />);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "登录" }));

    expect(await screen.findByText("邮箱或密码不正确。")).toBeInTheDocument();
  });
});
