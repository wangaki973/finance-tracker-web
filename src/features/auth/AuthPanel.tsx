import { Cloud, LogIn, RefreshCw } from "lucide-react";
import { useState, type FormEvent } from "react";

import {
  isCloudConfigured,
  login,
  register,
  resetPassword,
} from "@/lib/firebase";
import { getAuthErrorMessage } from "@/services/auth/auth-errors";
import type { AuthUser } from "@/services/auth/auth-gateway";

export type AuthActions = {
  signIn(email: string, password: string): Promise<AuthUser>;
  register(email: string, password: string): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
};

const defaultActions: AuthActions = {
  signIn: login,
  register,
  sendPasswordReset: resetPassword,
};

type AuthPanelProps = {
  service?: AuthActions;
  configured?: boolean;
};

type SubmittingAction = "login" | "register" | "reset" | null;

export function AuthPanel({ service = defaultActions, configured = isCloudConfigured }: AuthPanelProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submittingAction, setSubmittingAction] = useState<SubmittingAction>(null);
  const [formMessage, setFormMessage] = useState("");

  const submitting = submittingAction !== null;

  async function run(action: Exclude<SubmittingAction, null>, operation: () => Promise<unknown>) {
    setSubmittingAction(action);
    setFormMessage("");
    try {
      await operation();
      if (action === "reset") {
        setFormMessage("重设邮件已发送，请检查收件箱和垃圾邮件。" );
      }
    } catch (error) {
      setFormMessage(getAuthErrorMessage(error));
    } finally {
      setSubmittingAction(null);
    }
  }

  function handleLogin(event: FormEvent) {
    event.preventDefault();
    void run("login", () => service.signIn(email, password));
  }

  if (!configured) {
    return (
      <section className="cloud-panel cloud-panel-muted">
        <Cloud />
        <div>
          <strong>云同步尚未配置</strong>
          <span>当前仍可正常使用，数据只保存在这台设备。</span>
        </div>
      </section>
    );
  }

  return (
    <form className="cloud-login" onSubmit={handleLogin}>
      <div className="cloud-login-heading">
        <Cloud />
        <div>
          <strong>开启云同步</strong>
          <span>登录只验证账号，数据取舍会在下一步单独确认。</span>
        </div>
      </div>
      <input
        type="email"
        value={email}
        placeholder="邮箱"
        autoComplete="email"
        required
        onChange={(event) => setEmail(event.target.value)}
      />
      <input
        type="password"
        value={password}
        placeholder="密码（至少 6 位）"
        autoComplete="current-password"
        minLength={6}
        required
        onChange={(event) => setPassword(event.target.value)}
      />
      {formMessage ? <p className="cloud-form-message">{formMessage}</p> : null}
      <div className="cloud-login-actions">
        <button type="submit" disabled={submitting}>
          {submittingAction === "login" ? <RefreshCw className="spin" /> : <LogIn />}
          {submittingAction === "login" ? "登录中…" : "登录"}
        </button>
        <button
          type="button"
          disabled={submitting || !email.trim() || password.length < 6}
          onClick={() => void run("register", () => service.register(email, password))}
        >
          {submittingAction === "register" ? "创建中…" : "首次使用，创建账号"}
        </button>
      </div>
      <button
        type="button"
        className="cloud-reset-button"
        disabled={submitting || !email.trim()}
        onClick={() => void run("reset", () => service.sendPasswordReset(email))}
      >
        {submittingAction === "reset" ? "发送中…" : "忘记密码"}
      </button>
    </form>
  );
}
