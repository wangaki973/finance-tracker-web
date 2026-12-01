const AUTH_MESSAGES: Record<string, string> = {
  "auth/email-already-in-use": "这个邮箱已经注册，请直接登录。",
  "auth/invalid-credential": "邮箱或密码不正确。",
  "auth/invalid-email": "邮箱格式不正确。",
  "auth/weak-password": "密码至少需要 6 位。",
  "auth/network-request-failed": "网络连接失败，请检查网络后重试。",
  "auth/too-many-requests": "尝试次数过多，请稍后再试。",
  "auth/timeout": "连接认证服务超时，请检查网络后重试。",
};

export function getAuthErrorCode(error: unknown) {
  if (typeof error === "object" && error && "code" in error) {
    return String(error.code);
  }
  if (error instanceof Error && error.message.startsWith("auth/")) {
    return error.message;
  }
  return "";
}

export function getAuthErrorMessage(error: unknown) {
  return AUTH_MESSAGES[getAuthErrorCode(error)] ?? "账号操作失败，请稍后重试。";
}
