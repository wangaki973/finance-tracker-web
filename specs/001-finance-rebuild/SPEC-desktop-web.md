# Spec：desktop-web

## Objective

保留电脑浏览器入口，使用户可以通过同一账号查看和修改钱包，同时与安卓 APK 共用领域逻辑和同步规则。

## Tech Stack

- React 19、Vite 7、TypeScript 5.8。
- Firebase Web SDK。
- GitHub Pages 免费托管现有仓库的编译产物。

## Commands

```bash
npm run dev
npm run lint
npm test -- --run
npm run build:pages
npm run preview
```

发布命令只在用户另行允许后执行：

```bash
npm run publish
```

## Project Structure

```text
src/app/                 页面壳和依赖装配
src/features/            与安卓共用的功能界面
public/                  网页图标与离线资源
scripts/                 公开网页发布脚本
tests/e2e/web/           电脑网页端到端测试
```

## Code Style

```tsx
export function DesktopApp() {
  return <WalletShell platform="web" />;
}
```

- 平台差异通过适配器注入，不复制整套业务代码。
- 页面加载、错误和同步状态使用可见反馈。

## Testing Strategy

- Chromium 桌面视口端到端测试登录、记账、冲突和恢复。
- 构建后检查所有资源路径适配 `/finance-tracker-web/`。
- 发布前扫描编译产物中的敏感信息和真实财务数据。

## Boundaries

- Always：保持电脑核心流程可用；发布前构建与扫描；网页和 APK 独立版本化。
- Ask first：改变公开 URL；执行 GitHub Pages 发布；新增分析或追踪脚本。
- Never：把密码、财务数据、私钥或签名密钥写入公开产物。

## Success Criteria

- 产品总规格 FR-8 全部通过。
- 电脑端能完成查看、记账、认证、同步和冲突处理。
- 网页发布不会改变已安装 APK 的本地代码。

## Open Questions

- 无。网页地址和免费 GitHub Pages 方案保持不变。
