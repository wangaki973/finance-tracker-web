# Spec：identity

## Objective

保留现有 Firebase 邮箱密码账号，提供注册、登录、退出、会话持久化和密码重设，不让认证过程直接决定财务数据取舍。

## Tech Stack

- Firebase Authentication 12.19。
- React 19 表单与状态展示。
- 使用 Firebase 浏览器本地会话持久化。

## Commands

```bash
npm run lint
npm test -- --run src/services/auth src/features/auth
npm run build
```

## Project Structure

```text
src/services/auth/        认证网关和错误映射
src/features/auth/        登录、注册和密码重设界面
tests/services/auth/      网关与错误状态测试
```

## Code Style

```ts
export interface AuthGateway {
  signIn(email: string, password: string): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;
}
```

- UI 不直接调用 Firebase SDK。
- 对用户展示中文错误，不暴露令牌或内部异常详情。

## Testing Strategy

- 模拟 Firebase 成功、密码错误、邮箱非法、断网、超时和重设邮件结果。
- 组件测试提交中禁用状态和成功提示。
- Firebase 真机验证仅使用测试账号，不写入真实密码到仓库。

## Boundaries

- Always：邮箱去除首尾空格；认证错误可理解；登录只触发同步协调器。
- Ask first：更换 Firebase 项目；增加第三方登录；改变认证持久化方式。
- Never：保存或记录密码；在认证模块覆盖任何财务状态。

## Success Criteria

- 产品总规格 FR-4 全部通过。
- 密码重设请求有明确结果反馈。
- 登录成功后把控制权交给 `cloud-sync`，不直接读取或写入财务数据。

### 会话持久化补正（已批准）

- 用户成功登录一次后，关闭并重新打开安卓 App，仍保持登录状态，不要求重新输入邮箱、密码或验证码。
- VPN 从开启切换为关闭时，现有登录身份和本机财务数据保持不变；只暂停云端同步，不能退回登录页或导致 App 退出。
- VPN 从关闭切换为开启时，只恢复云端同步，不重新执行交互式登录，也不要求用户再次输入邮箱、密码或验证码。
- 仅在用户主动退出、清除 App 数据或服务端明确撤销账号会话时，才允许要求重新登录；普通断网、VPN 开关和云端连接失败不得清除本机会话。
- Firebase 认证持久化必须在注册认证监听器、发起登录和启动云端读取之前完成初始化，避免启动时的竞态条件。
- 认证初始化或网络请求失败必须被捕获并显示为可恢复状态，不能造成未处理异常或闪退。
- 不保存、记录或上传明文密码；修复不得清空、覆盖或迁移现有本机与云端财务数据。
- 自动化测试至少覆盖：持久化初始化顺序、离线启动保留会话、网络切换不触发退出、认证初始化失败不崩溃。

## Open Questions

- 无。继续使用现有 Firebase 项目与邮箱密码登录。
