# Spec：android-delivery

## Objective

把应用恢复为包含本地资源、可离线启动的传统安卓 APK，并提供用户主动触发的版本检查、下载、校验和系统安装流程。

## Tech Stack

- Capacitor 8.3 与原生 Android 工程。
- React/Vite 编译产物打包进 APK，不设置正式远程 `server.url`。
- GitHub Releases 存放 APK，GitHub Pages 存放不含秘密的版本清单。
- 使用安卓系统安装确认，不尝试静默安装。

## Commands

```bash
npm run lint
npm test -- --run src/services/update
npm run build
npx cap sync android
cd android && ./gradlew test assembleDebug
```

签名发布命令在 Plan 中确定，执行发布前必须再次获得用户允许。

## Project Structure

```text
src/services/update/              版本清单、比较、下载状态和校验接口
src/features/update/              检查更新与更新说明界面
android/app/src/main/             安卓下载、FileProvider 和安装桥接
release/                          版本清单模板与发布说明，不存放密钥
tests/services/update/            版本与校验测试
```

## Code Style

```ts
export interface AppUpdateGateway {
  check(currentVersionCode: number): Promise<UpdateCheckResult>;
  download(release: AppRelease): Promise<DownloadedPackage>;
  requestInstall(file: DownloadedPackage): Promise<void>;
}
```

- Web 端提供不支持 APK 更新的明确结果，安卓端注入原生实现。
- 下载、校验和安装是分离步骤，每步都有可见状态和可恢复错误。

## Testing Strategy

- 单元测试版本代码比较、清单校验、无更新和哈希不匹配。
- 单元测试原生环境会注销旧 Service Worker 并清理旧页面缓存，但不会触碰 `localStorage`、IndexedDB 或 Firebase 登录状态。
- Android 测试验证离线启动、本地资源加载、下载权限和安装 Intent。
- 真机验收覆盖旧版覆盖安装、旧页面缓存清理、取消安装、错误包和断网。

## Boundaries

- Always：同一应用 ID；同一签名；安装前 SHA-256 校验；用户确认下载和安装。
- Ask first：创建或更换签名密钥；请求“安装未知应用”权限；上传 GitHub Release；修改应用 ID。
- Never：提交签名密钥或密码；静默安装；下载失败时影响财务数据；清理财务存储或登录状态；恢复远程 `server.url` 作为正式方案。

## Success Criteria

- 产品总规格 FR-9、FR-10 全部通过。
- 飞行模式下 APK 可启动和记账。
- 新 APK 能覆盖安装旧 APK，财务数据保留。
- 覆盖安装后使用旧缓存未命中的 APK 本地入口启动；首次启动自动注销遗留 Service Worker 并删除旧页面缓存。
- Android 缓存清理不得删除 `localStorage`、IndexedDB、Firebase 登录状态或钱包快照。
- App 内可识别更新、下载、校验并唤起安卓安装确认页。
- 手机更新卡片采用纵向布局：标题和完整版本号在上，全宽“检查更新”按钮在下，按钮文字不得换成竖排。

## Open Questions

- 现有手机 APK 的签名是否与后续专用签名一致，需要在 Plan 的只读审计中确认；不一致时按总规格执行一次性安全迁移安装。
