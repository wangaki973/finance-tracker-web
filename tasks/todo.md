# 我的钱包整体重构任务清单

- 清单版本：0.2
- 状态：追加任务 T46–T52 等待用户审批；历史任务状态按原记录保留
- 对应计划：[`plan.md`](plan.md)
- 对应规格：[`../specs/001-finance-rebuild/`](../specs/001-finance-rebuild/)
- 执行规则：严格按依赖顺序实施；每完成一项即验证并更新勾选状态；规格变化必须先退回 Spec。

## 执行标记

- `[ ]`：尚未开始。
- `[x]`：已完成并通过验证。
- `审批点`：执行外部写入、签名、公开发布或手机卸载前，必须再次获得用户明确允许。

## P0：保护基线与建立测试能力

- [x] **T00：核对忽略规则并记录重构基线**
  - 依赖：无。
  - 工作：确认 `.env.local`、构建产物、APK、密钥和本地临时文件不会进入 Git；记录当前版本、APK 证书、目录和构建状态。
  - Acceptance：基线文档不包含密码、令牌、真实财务数据或完整密钥；现有项目状态可追溯。
  - Verify：`git check-ignore .env.local android/app/build/outputs/apk/debug/app-debug.apk`；`npm run build`。
  - Files：`.gitignore`、`docs/重构基线.md`。

- [x] **T01：建立非敏感 Git 基线**
  - 依赖：T00。
  - 工作：检查暂存清单后，创建重构前基线提交，便于逐任务回滚。
  - Acceptance：提交不包含 `.env.local`、真实财务数据、APK、构建产物或密钥；工作区基线有明确提交号。
  - Verify：`git status --short`；`git show --stat --oneline HEAD`；敏感词与大文件扫描。
  - Files：不新增业务文件；只记录当前允许跟踪的项目文件。

- [x] **T02：安装并配置单元测试框架**
  - 依赖：T01。
  - 工作：增加 Vitest、jsdom、React Testing Library 和 fake-indexeddb 开发依赖，配置统一测试环境。
  - Acceptance：存在可运行的空白冒烟测试；测试不会连接真实 Firebase。
  - Verify：`npm test -- --run`；`npm run lint`。
  - Files：`package.json`、`package-lock.json`、`vitest.config.ts`、`tests/setup.ts`、`tests/smoke.test.ts`。

## P1：`finance-core`

- [x] **T03：先写 v3 财务模型测试**
  - 依赖：T02。
  - 工作：用测试定义 `schemaVersion`、revision、账户更新时间、删除标记、流水和同步元数据的合同。
  - Acceptance：测试覆盖合法模型、缺失字段、非法金额和稳定 ID；因实现尚未完成而按预期失败。
  - Verify：`npm test -- --run tests/domain/finance/model.test.ts`。
  - Files：`tests/domain/finance/model.test.ts`、`src/domain/finance/types.ts`。

- [x] **T04：实现 v3 财务模型与运行时校验**
  - 依赖：T03。
  - 工作：实现类型、默认标签、默认汇率和运行时校验，不包含真实账户数据。
  - Acceptance：T03 测试全部通过；默认状态没有真实财务记录。
  - Verify：`npm test -- --run tests/domain/finance/model.test.ts`；`npm run lint`。
  - Files：`src/domain/finance/types.ts`、`src/domain/finance/schema.ts`、`src/domain/finance/defaults.ts`、`tests/domain/finance/model.test.ts`。

- [x] **T05：先写财务命令测试**
  - 依赖：T04。
  - 工作：测试新增、改名、删除、快速加减、目标余额、流水和不可变数据。
  - Acceptance：覆盖正常路径、负余额、两位小数、不存在账户和非法输入；实现前测试按预期失败。
  - Verify：`npm test -- --run tests/domain/finance/commands.test.ts`。
  - Files：`tests/domain/finance/commands.test.ts`、`src/domain/finance/commands.ts`。

- [x] **T06：实现财务命令纯函数**
  - 依赖：T05。
  - 工作：实现由调用方注入时间和 ID 的命令函数，并维护账户 `updatedAt`、删除标记和流水。
  - Acceptance：T05 全部通过；输入对象不被修改；删除账户不会物理丢失合并信息。
  - Verify：`npm test -- --run tests/domain/finance`；`npm run lint`。
  - Files：`src/domain/finance/commands.ts`、`src/domain/finance/factories.ts`、`tests/domain/finance/commands.test.ts`。

## P2：`asset-summary`

- [x] **T07：测试并实现汇率与资产汇总**
  - 依赖：T04。
  - 工作：先写失败测试，再实现三币种换算、分类合计、分组合计和总资产纯函数。
  - Acceptance：覆盖 CNY、USD、HKD、零值、负值和多账户；已删除账户不参与汇总。
  - Verify：`npm test -- --run tests/domain/summary/summary.test.ts`。
  - Files：`src/domain/summary/summary.ts`、`tests/domain/summary/summary.test.ts`。

- [x] **T08：迁移总资产与汇率界面到新查询**
  - 依赖：T07。
  - 工作：让现有页面使用新汇总函数，保留眼睛隐藏、手动汇率和现有文案。
  - Acceptance：总资产位于个人资料页；隐藏状态不进入钱包数据；页面数值与纯函数一致。
  - Verify：`npm test -- --run tests/features/summary/summary-ui.test.tsx`；`npm run build`。
  - Files：`src/features/summary/SummaryCard.tsx`、`src/features/summary/FxSettingsDialog.tsx`、`tests/features/summary/summary-ui.test.tsx`、`src/App.tsx`。

## P3：`local-storage`

- [x] **T09：测试并建立 IndexedDB 基础仓库**
  - 依赖：T04、T02。
  - 工作：先测试读写、事务失败和重启读取，再实现 `wallet` 与 `sync-meta` 存储。
  - Acceptance：写入成功后才返回成功；失败不会覆盖已有记录；不使用外部运行时依赖。
  - Verify：`npm test -- --run tests/data/local/indexed-db.test.ts`。
  - Files：`src/data/local/database.ts`、`src/data/local/finance-repository.ts`、`tests/data/local/indexed-db.test.ts`。

- [x] **T10：先写旧 v2 数据迁移测试**
  - 依赖：T09。
  - 工作：覆盖正常旧数据、缺字段、损坏 JSON、重复迁移和空白状态。
  - Acceptance：测试明确要求迁移前保留原始值，禁止解析失败时写入空白数据。
  - Verify：`npm test -- --run tests/data/local/migration-v2.test.ts`。
  - Files：`tests/data/local/migration-v2.test.ts`、`src/data/local/migrate-v2.ts`。

- [x] **T11：实现 v2 → v3 幂等迁移**
  - 依赖：T10。
  - 工作：迁移现有 `finance-tracker::wallet-v2`，补齐账户时间、revision 和删除标记；迁移成功后仍保留旧键。
  - Acceptance：重复运行不新增重复账户或流水；损坏数据保持原样并返回可恢复错误。
  - Verify：`npm test -- --run tests/data/local/migration-v2.test.ts`；`npm run lint`。
  - Files：`src/data/local/migrate-v2.ts`、`src/data/local/finance-repository.ts`、`tests/data/local/migration-v2.test.ts`。

- [x] **T12：测试并实现最近 10 份快照**
  - 依赖：T09。
  - 工作：实现迁移、上传、下载、合并和恢复前快照，超过 10 份时只清理最旧记录。
  - Acceptance：快照包含时间、原因和钱包副本，不包含密码或认证令牌；可以恢复指定快照。
  - Verify：`npm test -- --run tests/data/local/snapshots.test.ts`。
  - Files：`src/data/local/snapshot-repository.ts`、`tests/data/local/snapshots.test.ts`。

- [x] **T13：实现备份恢复与 JSON 导出界面**
  - 依赖：T12。
  - 工作：增加快照列表、恢复二次确认和不含秘密的 JSON 导出。
  - Acceptance：恢复生成新的本地修改；导出文件可解析且不含密码、令牌和 Firebase 配置。
  - Verify：`npm test -- --run tests/features/backup/backup-panel.test.tsx`；浏览器手动下载检查。
  - Files：`src/features/backup/BackupPanel.tsx`、`src/features/backup/export-backup.ts`、`tests/features/backup/backup-panel.test.tsx`、`src/App.tsx`。

## P4：`identity`

- [x] **T14：测试并抽离 Firebase AuthGateway**
  - 依赖：T02。
  - 工作：先覆盖登录、注册、退出、会话、超时和中文错误，再把 Firebase 调用封装到认证网关。
  - Acceptance：界面层不直接调用 Firebase Auth；认证模块不读写钱包。
  - Verify：`npm test -- --run tests/services/auth/auth-gateway.test.ts`。
  - Files：`src/services/auth/auth-gateway.ts`、`src/services/auth/firebase-auth-gateway.ts`、`src/services/auth/auth-errors.ts`、`tests/services/auth/auth-gateway.test.ts`。

- [x] **T15：增加密码重设并重构认证界面**
  - 依赖：T14。
  - 工作：增加发送重设邮件入口、提交状态和成功／失败提示，保留登录注册退出。
  - Acceptance：用户可输入邮箱请求重设；认证成功只通知同步协调器，不覆盖钱包。
  - Verify：`npm test -- --run tests/features/auth/auth-panel.test.tsx`；`npm run build`。
  - Files：`src/features/auth/AuthPanel.tsx`、`tests/features/auth/auth-panel.test.tsx`、`src/components/cloud-sync-panel.tsx`、`src/App.tsx`。

## P5：`cloud-sync`

- [x] **T16：先写 Firestore v3 映射与 revision 事务测试**
  - 依赖：T04、T14。
  - 工作：定义旧文档读取、v3 文档读取、期望 revision 写入和并发失败行为。
  - Acceptance：测试不连接真实 Firebase；revision 不匹配时明确返回冲突且不写入。
  - Verify：`npm test -- --run tests/data/cloud/firestore-wallet.test.ts`。
  - Files：`tests/data/cloud/firestore-wallet.test.ts`、`src/data/cloud/firestore-wallet.ts`、`src/data/cloud/cloud-types.ts`。

- [x] **T17：实现 Firestore 钱包网关**
  - 依赖：T16。
  - 工作：沿用 `wallets/{uid}`，实现旧数据读取、v3 映射、监听和带 revision 的事务写入。
  - Acceptance：没有无条件 `setDoc` 覆盖路径；事务回调不修改 React 或本地应用状态。
  - Verify：`npm test -- --run tests/data/cloud/firestore-wallet.test.ts`；`npm run lint`。
  - Files：`src/data/cloud/firestore-wallet.ts`、`src/data/cloud/cloud-types.ts`、`src/lib/firebase.ts`、`tests/data/cloud/firestore-wallet.test.ts`。

- [x] **T18：先写确定性冲突合并测试**
  - 依赖：T06、T07。
  - 工作：测试账户 ID、更新时间、删除标记、流水 ID、标签、汇率和重复合并。
  - Acceptance：相同输入始终得到相同结果；同一冲突重复合并不产生重复记录。
  - Verify：`npm test -- --run tests/domain/merge/merge.test.ts`。
  - Files：`tests/domain/merge/merge.test.ts`、`src/domain/merge/merge.ts`、`src/domain/merge/diff.ts`。

- [x] **T19：实现差异摘要与合并器**
  - 依赖：T18。
  - 工作：实现 Spec FR-5 的确定性规则和预览所需摘要。
  - Acceptance：T18 全部通过；合并不直接触发存储或网络写入。
  - Verify：`npm test -- --run tests/domain/merge`；`npm run lint`。
  - Files：`src/domain/merge/merge.ts`、`src/domain/merge/diff.ts`、`tests/domain/merge/merge.test.ts`。

- [x] **T20：先写同步状态机测试**
  - 依赖：T11、T12、T17、T19。
  - 工作：覆盖登录四分支、local-dirty、cloud-newer、conflict、离线和错误状态。
  - Acceptance：测试明确禁止登录、监听或失败路径静默覆盖本地状态。
  - Verify：`npm test -- --run tests/services/sync/sync-machine.test.ts`。
  - Files：`tests/services/sync/sync-machine.test.ts`、`src/services/sync/sync-machine.ts`、`src/services/sync/sync-events.ts`。

- [x] **T21：实现显式同步状态机与登录协调服务**
  - 依赖：T20。
  - 工作：把认证、本地加载和云端检查编排为显式状态机；在 T27 统一替换 `App.tsx` 中的旧装配，避免中间提交失去可用数据源。
  - Acceptance：协调服务中登录只进行比较；冲突未决时不写任一侧；页面接入由 T27 完成。
  - Verify：`npm test -- --run tests/services/sync/sync-machine.test.ts`；`npm run build`。
  - Files：`src/services/sync/sync-machine.ts`、`src/services/sync/sync-coordinator.ts`、`src/services/sync/sync-events.ts`。

- [x] **T22：先写手动上传与下载测试**
  - 依赖：T21。
  - 工作：覆盖上传成功、云端为空、revision 冲突、下载成功、本地 dirty、断网和重试。
  - Acceptance：上传和下载方向清晰；任何覆盖分支都要求快照与确认。
  - Verify：`npm test -- --run tests/services/sync/manual-sync.test.ts`。
  - Files：`tests/services/sync/manual-sync.test.ts`、`src/services/sync/manual-sync.ts`。

- [x] **T23：实现“上传本机”和“下载云端”命令**
  - 依赖：T22。
  - 工作：实现 Firestore 事务上传、安全下载、更新时间和本地 sync-meta 更新。
  - Acceptance：手机本地修改可上传；revision 变化时转冲突；下载不覆盖未上传修改。
  - Verify：`npm test -- --run tests/services/sync/manual-sync.test.ts`；`npm run lint`。
  - Files：`src/services/sync/manual-sync.ts`、`src/services/sync/sync-coordinator.ts`、`tests/services/sync/manual-sync.test.ts`。

- [x] **T24：实现同步操作面板**
  - 依赖：T23、T15。
  - 工作：显示账号、状态、本机／云端更新时间，以及两个方向明确的按钮。
  - Acceptance：不再存在可执行覆盖却只写“同步”的模糊按钮；本机 dirty 突出上传，云端更新突出下载。
  - Verify：`npm test -- --run tests/features/sync/sync-panel.test.tsx`；`npm run build`。
  - Files：`src/features/sync/SyncPanel.tsx`、`tests/features/sync/sync-panel.test.tsx`、`src/components/cloud-sync-panel.tsx`、`src/App.tsx`。

- [x] **T25：实现冲突预览与四种决策界面**
  - 依赖：T19、T23、T12。
  - 工作：展示两侧时间、账户数、流水数、总资产和合并预览；支持合并、保留本地、使用云端和暂不处理。
  - Acceptance：覆盖动作二次确认；操作失败保持两份原数据；成功后显示结果。
  - Verify：`npm test -- --run tests/features/conflicts/conflict-dialog.test.tsx`；`npm run build`。
  - Files：`src/features/conflicts/ConflictDialog.tsx`、`src/features/conflicts/conflict-presenter.ts`、`tests/features/conflicts/conflict-dialog.test.tsx`、`src/App.tsx`。

- [x] **T26：使用 Firebase Emulator 验证并发与权限**
  - 依赖：T17、T23、T25。
  - 工作：配置本地 Emulator 测试旧文档迁移、同 revision 写入、并发冲突和跨用户拒绝。
  - Acceptance：不访问真实 Firebase；两个客户端同时写入时最多一个成功，另一个进入冲突。
  - Verify：`npm run test:integration`。
  - Files：`firebase.json`、`tests/integration/sync/firestore-sync.test.ts`、`package.json`、`firestore.rules`。

## P6：应用装配与电脑网页

- [x] **T27：拆分应用装配并迁移账户界面**
  - 依赖：T08、T13、T15、T24、T25。
  - 工作：将巨型 `App.tsx` 缩减为页面组合，把账户增删改和快捷记账接入新领域与本地仓库。
  - Acceptance：四个导航和现有主要视觉保留；所有编辑先可靠写本地再更新状态。
  - Verify：`npm test -- --run tests/features/accounts`；`npm run build`。
  - Files：`src/app/App.tsx`、`src/features/accounts/AccountsPage.tsx`、`src/features/accounts/AccountEditor.tsx`、`tests/features/accounts/accounts-page.test.tsx`、`src/main.tsx`。

- [x] **T28：隔离 Web 与 Android 平台行为**
  - 依赖：T27。
  - 工作：建立平台适配器；只在普通网页注册 Service Worker；网页不显示 APK 安装操作。
  - Acceptance：网页和 Android 共用业务代码；原生环境不注册 Service Worker。
  - Verify：`npm test -- --run tests/app/platform.test.ts`；`npm run build`；`npm run build:pages`。
  - Files：`src/app/platform.ts`、`src/main.tsx`、`tests/app/platform.test.ts`、`vite.config.ts`。

- [x] **T29：修正网页缓存与离线策略**
  - 依赖：T28。
  - 工作：导航 network-first、哈希资源 cache-first，并确保新版入口不会长期卡在旧版本。
  - Acceptance：首次在线后断网仍能打开网页；重新联网可获取新版入口。
  - Verify：`npm run build:pages`；本地预览中完成在线／离线手测。
  - Files：`public/sw.js`、`src/main.tsx`、`tests/app/service-worker.test.ts`。

- [x] **T30：增加 Web 关键路径 E2E**
  - 依赖：T26、T29。
  - 工作：加入 Playwright，覆盖未登录记录、登录冲突、合并、上传和另一会话下载。
  - Acceptance：测试使用本地 Emulator 和测试数据，不访问真实账号或云端。
  - Verify：`npm run test:e2e`。
  - Files：`package.json`、`package-lock.json`、`playwright.config.ts`、`tests/e2e/wallet-sync.spec.ts`。

- [x] **T31：更新真实项目说明与发布前扫描**
  - 依赖：T29。
  - 工作：重写错误 README，记录开发、测试、数据安全和发布步骤；发布脚本在上传前扫描秘密与真实数据模式。
  - Acceptance：README 不再描述二次元周边工具；扫描失败时发布中止。
  - Verify：`npm run build:pages`；以测试敏感字符串验证扫描能阻止发布但不执行真实上传。
  - Files：`README.md`、`scripts/check-public-build.mjs`、`scripts/publish-pages.mjs`、`package.json`、`AGENTS.md`。

## P7：`android-delivery`

- [x] **T32：恢复打包本地资源的传统 APK**
  - 依赖：T28。
  - 工作：删除正式 `server.url`，同步本地 `dist`，确认无网启动。
  - Acceptance：APK 不请求 GitHub Pages 才能显示主界面；飞行模式可查看和记账。
  - Verify：`npm run build`；`npx cap sync android`；`cd android && ./gradlew test assembleDebug`；真机飞行模式手测。
  - Files：`capacitor.config.ts`、`android/app/src/main/assets/capacitor.config.json`、`android/app/src/main/assets/public/`（生成目录）。
  - 实施记录：Debug APK 已确认包含本地 `index.html` 和哈希资源，且包内配置不存在 `server.url`；当前未连接 Android 设备，最终真机飞行模式验收并入 T43。

- [x] **T33：测试并实现版本清单服务**
  - 依赖：T02。
  - 工作：校验版本清单、比较 versionCode、处理无更新、格式错误和最低版本。
  - Acceptance：清单异常不会触发下载；Web 平台返回“不支持 APK 更新”。
  - Verify：`npm test -- --run tests/services/update/update-service.test.ts`。
  - Files：`src/services/update/update-types.ts`、`src/services/update/update-service.ts`、`tests/services/update/update-service.test.ts`、`release/latest.example.json`。

- [x] **T34：实现 Android 更新插件的版本与下载能力**
  - 依赖：T32、T33。
  - 工作：创建 Capacitor 自定义插件，返回当前版本、下载到应用缓存并计算 SHA-256。
  - Acceptance：下载进度可报告；校验不一致删除临时文件；不接触钱包数据。
  - Verify：`cd android && ./gradlew test assembleDebug`；使用本地测试 APK 验证哈希。
  - Files：`android/app/src/main/java/com/myfinance/tracker/update/AppUpdatePlugin.java`、`android/app/src/main/java/com/myfinance/tracker/update/ApkDownloader.java`、`android/app/src/main/java/com/myfinance/tracker/MainActivity.java`、`src/services/update/android-update-gateway.ts`。

- [x] **T35：实现安卓系统安装确认流程**
  - 依赖：T34。
  - 工作：增加安装未知应用权限声明、FileProvider 路径和安装 Intent；缺权限时打开对应系统设置。
  - Acceptance：只有 SHA-256 通过的 APK 可进入系统安装页；用户取消不影响当前 App 和财务数据。
  - Verify：`cd android && ./gradlew test assembleDebug`；真机测试允许、拒绝和取消安装。
  - Files：`android/app/src/main/AndroidManifest.xml`、`android/app/src/main/res/xml/file_paths.xml`、`android/app/src/main/java/com/myfinance/tracker/update/AppUpdatePlugin.java`、`src/services/update/android-update-gateway.ts`。
  - 实施记录：Manifest、受限 FileProvider、未知来源设置跳转和系统安装 Intent 已构建通过；当前无连接设备，允许／拒绝／取消的真机验收并入 T43–T44。

- [x] **T36：实现检查更新界面**
  - 依赖：T33、T35。
  - 工作：在个人资料页显示当前版本、检查更新、更新说明、下载进度和错误反馈。
  - Acceptance：无更新提示明确；下载和安装均由用户主动确认；电脑网页隐藏安装操作。
  - Verify：`npm test -- --run tests/features/update/update-panel.test.tsx`；`npm run build`。
  - Files：`src/features/update/UpdatePanel.tsx`、`tests/features/update/update-panel.test.tsx`、`src/app/App.tsx`、`src/services/update/update-service.ts`。

- [x] **T37：审批点——创建并保护专用 APK 签名密钥**
  - 依赖：T32。
  - 工作：先向用户说明保存位置和备份责任；获得当次允许后创建密钥、配置本机私密属性并验证未进入 Git。
  - Acceptance：密钥和密码不在仓库；至少有一份用户可控制的离线备份方案；记录证书 SHA-256 公钥指纹。
  - Verify：`git status --short`；`keytool -list`；构建签名 APK 后执行 `apksigner verify --print-certs`。
  - Files：`android/app/build.gradle`、`release/README.md`、`.gitignore`；密钥与私密属性位于仓库外，不列入 Files。

- [x] **T38：建立 APK 版本清单和发布产物脚本**
  - 依赖：T35、T37。
  - 工作：生成 APK 文件名、SHA-256、公开清单和更新说明；脚本默认只在本地生成，不自动上传。
  - Acceptance：versionCode 单调递增；清单与 APK 哈希一致；产物不含秘密和财务数据。
  - Verify：本地运行生成命令；`shasum -a 256` 对比；`apksigner verify --print-certs`。
  - Files：`scripts/build-android-release.mjs`、`scripts/create-release-manifest.mjs`、`release/README.md`、`package.json`、`.gitignore`。

## P8：最终验证、安全迁移与发布

- [x] **T39：执行全量自动化回归**
  - 依赖：T30、T31、T36、T38。
  - 工作：依次运行类型检查、单元、集成、E2E、网页构建和 Android 构建。
  - Acceptance：所有命令通过；没有被跳过的阻塞级测试；构建日志不含秘密或财务数据。
  - Verify：`npm run lint`；`npm test -- --run`；`npm run test:integration`；`npm run test:e2e`；`npm run build:pages`；`cd android && ./gradlew test assembleRelease`。
  - Files：只在发现缺陷时回到对应任务修复；不得在本任务临时绕过失败测试。

- [x] **T39A：修复旧 Service Worker 导致覆盖安装后仍运行旧页面**
  - 依赖：T39。
  - 工作：先补充失败测试，再实现 Android 从旧缓存未命中的本地入口启动，随后注销遗留 Service Worker 并删除旧页面缓存。
  - Acceptance：覆盖安装后加载 APK 内置新版界面；财务 `localStorage`、IndexedDB、快照和 Firebase 登录状态均保留；登录不会自动覆盖本机数据。
  - Verify：`npm test -- --run tests/app/native-cache-cleanup.test.ts`；`npm run build`；覆盖安装旧版真机后确认出现方向明确的上传／下载按钮。
  - Files：`src/app/native-cache-cleanup.ts`、`src/main.tsx`、`capacitor.config.ts`、`tests/app/native-cache-cleanup.test.ts`。
  - 实施记录：真机覆盖安装后旧 Service Worker 注册与钱包页面缓存均为 0；登录状态和钱包存储保留；个人资料页显示方向明确的上传／下载按钮和冲突预览，没有自动覆盖。

- [x] **T39B：修复手机同步卡片排版**
  - 依赖：T39A。
  - 工作：按用户选择的方案 A，将状态、更新时间和上传／下载操作改为纵向完整布局。
  - Acceptance：两个按钮均为全宽横排；文字不竖排；同步卡片不产生异常高度；底部内容可滚动查看。
  - Verify：`npm run lint`；`npm run build`；真机 1200 × 2670 截图检查。
  - Files：`src/index.css`。
  - 实施记录：真机确认状态标题、两行更新时间和两个全宽按钮均为横排；页面可滚动到底部，底部导航未遮挡同步卡片内容。

- [x] **T39C：修复手机更新卡片排版**
  - 依赖：T39B。
  - 工作：按用户选择的方案 A，将更新标题和版本号置于上方，将“检查更新”改为下方全宽按钮。
  - Acceptance：完整版本号可读；“检查更新”保持横排；更新卡片不横向挤压。
  - Verify：`npm run lint`；`npm run build`；真机 1200 × 2670 截图检查。
  - Files：`src/index.css`。
  - 实施记录：真机页面结构确认卡片为纵向网格；完整版本号可见；“检查更新”按钮为全宽横排且禁止文字换行。

- [ ] **T40：审批点——只读核对真实云端与手机迁移条件**
  - 依赖：T39。
  - 工作：获得允许后，只读确认 Firebase 当前钱包存在、更新时间和可解析性并导出 JSON；若旧版线上页面没有方向明确的上传入口，先完成 T41，让旧 App 加载兼容新版网页后再主动上传手机数据。
  - Acceptance：电脑能看到与手机一致的最新数据；JSON 可解析；没有进行云端写入或手机卸载。
  - Verify：对比账户数、流水数、总资产和更新时间；记录脱敏验收结果。
  - Files：`docs/迁移验收记录.md`。

- [ ] **T41：审批点——发布兼容新版电脑网页**
  - 依赖：T39，以及 T40 的云端可解析与 JSON 备份检查点；手机最终数据对比在本任务发布后回到 T40 完成。
  - 工作：获得当次公开发布允许后，只上传扫描通过的网页编译产物。
  - Acceptance：公开产物不含财务数据、密码或私钥；电脑端登录后数据正确；旧手机网页外壳可加载新版安全同步界面。
  - Verify：线上冒烟测试；查看发布提交清单；再次运行公开产物扫描。
  - Files：无源码修改；只发布已验证的 `dist` 产物。

- [ ] **T42：审批点——构建并发布签名版 2.0.0 APK**
  - 依赖：T41、T38。
  - 工作：获得允许后构建签名 APK、上传 GitHub Release，并发布对应版本清单。
  - Acceptance：APK 为 `versionCode 7`／`versionName 2.0.0`；哈希和签名匹配；公开内容不含秘密和财务数据。
  - Verify：`apksigner verify --print-certs`；下载线上 APK 后重新计算 SHA-256；版本清单校验。
  - Files：无源码修改；仅发布经过验证的 APK、更新说明和版本清单。

- [ ] **T43：审批点——完成一次性手机安装切换**
  - 依赖：T40、T42。
  - 工作：再次确认云端和 JSON 备份后，由用户卸载 Debug 签名 1.5，安装发布签名 2.0.0 并登录恢复。
  - Acceptance：账户、流水、汇率和总资产与迁移前一致；手机可离线启动；可手动上传和下载。
  - Verify：逐项对比 T40 记录；飞行模式记一笔后恢复网络上传，再由电脑下载核对。
  - Files：`docs/迁移验收记录.md`。

- [ ] **T44：发布 2.0.1 并验证 App 内更新闭环**
  - 依赖：T43。
  - 工作：生成只含版本验证性微小变更的 2.0.1，按审批流程发布，并从 2.0.0 内检查、下载和安装。
  - Acceptance：无需再次卸载；安卓系统允许覆盖安装；本地和云端财务数据保持不变。
  - Verify：安装后检查 versionCode 增长、签名指纹相同、数据一致和离线启动。
  - Files：版本号和更新说明相关文件，具体在实施时限制在 5 个以内。

- [ ] **T45：收尾文档与最终验收**
  - 依赖：T44。
  - 工作：更新 README、操作说明、备份恢复、上传下载和更新说明；记录最终测试证据。
  - Acceptance：用户能够独立完成记账、上传、下载、冲突处理、备份恢复和 App 内更新；所有 Spec 成功条件有证据。
  - Verify：按 `spec.md` 第 7 节逐条验收；`git status --short`；最终敏感信息扫描。
  - Files：`README.md`、`docs/使用说明.md`、`docs/最终验收.md`、`tasks/todo.md`。

## P9：VPN 切换时保持登录

- [x] **T46：先写认证会话初始化回归测试**
  - 依赖：T39C。
  - 工作：用可注入适配器定义认证持久化初始化、监听注册和取消订阅的执行顺序，先建立会失败的测试。
  - Acceptance：测试覆盖“初始化完成后才监听”“初始化失败被捕获”“组件提前卸载后不再回调”；测试不连接真实 Firebase。
  - Verify：`npm test -- --run tests/services/auth/session-bootstrap.test.ts`。
  - Files：`tests/services/auth/session-bootstrap.test.ts`、`src/services/auth/session-bootstrap.ts`。
  - 实施记录：已用 4 个测试锁定初始化顺序、失败捕获、提前取消和认证操作等待行为；实现前测试按预期失败。

- [x] **T47：实现认证初始化屏障并接入 Firebase**
  - 依赖：T46。
  - 工作：实现一次性的会话持久化初始化 Promise；认证监听、登录和注册均等待初始化结束；移除未等待的 `setPersistence` 调用。
  - Acceptance：不存在未处理的持久化 Promise；离线或初始化失败不导致 App 退出；不记录密码或令牌；现有登录接口保持兼容。
  - Verify：`npm test -- --run tests/services/auth tests/features/auth`；`npm run lint`。
  - Files：`src/services/auth/session-bootstrap.ts`、`src/lib/firebase.ts`、`tests/services/auth/session-bootstrap.test.ts`、`tests/services/auth/auth-gateway.test.ts`。
  - 实施记录：认证监听、登录、注册、退出和密码重设均通过同一个初始化屏障；初始化失败被捕获后继续使用当前会话模式，不产生未处理拒绝。

- [x] **T48：先写离线保持账号和本机钱包回归测试**
  - 依赖：T47。
  - 工作：覆盖登录会话已恢复但 Firestore 不可达的启动路径，以及网络恢复后的再次上传／下载路径。
  - Acceptance：断网结果保留用户身份、本机钱包和同步元数据，并进入 `offline-pending`；测试明确禁止把网络失败映射成退出登录。
  - Verify：`npm test -- --run tests/services/sync/sync-coordinator.test.ts tests/services/sync/manual-sync.test.ts`。
  - Files：`tests/services/sync/sync-coordinator.test.ts`、`tests/services/sync/manual-sync.test.ts`。
  - 实施记录：新增云端不可达时保留钱包与同步元数据、非网络错误继续上抛的回归测试；实现前离线测试按预期失败。

- [x] **T49：实现云端离线与登录状态解耦**
  - 依赖：T48。
  - 工作：统一识别可恢复网络错误；云端初始化读取失败时返回保留本机状态的离线会话；App 只更新同步状态，不修改认证用户。
  - Acceptance：VPN 关闭时仍能查看和修改本机数据；不会退回登录页或清空数据；VPN 恢复后现有上传／下载操作可直接复用当前用户。
  - Verify：`npm test -- --run tests/services/sync tests/services/auth tests/features/auth`；`npm run lint`。
  - Files：`src/services/sync/network-errors.ts`、`src/services/sync/sync-coordinator.ts`、`src/services/sync/manual-sync.ts`、`src/app/App.tsx`、`tests/services/sync/sync-coordinator.test.ts`。
  - 实施记录：启动云端读取遇到可恢复网络错误时返回 `offline-pending`，保留当前用户、本机钱包和同步元数据；手动同步复用统一网络错误判断。现有 App 装配无需额外修改即可保持用户身份。

- [x] **T50：执行完整回归并构建本地安卓候选版**
  - 依赖：T49。
  - 工作：运行全量单元测试、类型检查、网页构建和 Android 构建；生成沿用正式签名的候选 APK，但不上传或公开发布。
  - Acceptance：所有自动化检查通过；APK 应用 ID 与签名不变；构建产物不含密码、令牌、真实财务数据或私钥。
  - Verify：`npm test -- --run`；`npm run lint`；`npm run build:pages`；`npm run build:android-release`；`apksigner verify --print-certs`。
  - Files：仅允许修改版本号和本地发布说明相关文件；APK 为忽略的构建产物。
  - 实施记录：111 个测试、TypeScript 检查、网页构建、公开产物扫描和 Android Release 构建通过；候选版为 `versionCode 8`／`versionName 2.0.1`，应用 ID 与正式签名保持不变。

- [x] **T51：审批点——发布修复版和更新清单**
  - 依赖：T50。
  - 工作：获得用户当次发布允许后，上传签名 APK，并更新公开版本清单，使已安装 App 能检查到新版。
  - Acceptance：线上 APK 哈希、版本号和签名与本地产物一致；公开内容不含财务数据、账号、密码或密钥。
  - Verify：重新下载线上 APK 并核对 SHA-256 与签名；检查公开版本清单。
  - Files：公开版本清单与发布说明；不修改财务数据。
  - 实施记录：用户已明确允许发布。GitHub Release `v2.0.1` 和 Pages 更新清单发布成功；Release API 返回 APK 为 uploaded，线上 SHA-256 与本地候选版一致，Pages 部署状态为 success，公开内容扫描通过。

- [ ] **T52：安卓真机验收登录保持与 VPN 切换**
  - 依赖：T51。
  - 工作：用户通过 App 内更新安装修复版，依次验证“登录 → 关闭 VPN → 关闭并重开 App → 本机查看／记账 → 打开 VPN → 手动上传或下载”。
  - Acceptance：全程不重新输入账号、密码或验证码；无闪退；关闭 VPN 时只显示离线；打开 VPN 后可直接同步；本机与云端数据均未被意外覆盖。
  - Verify：真机操作结果；如仍闪退，再连接 USB 调试并采集限定范围的 Android 崩溃日志，不输出财务请求内容。
  - Files：`tasks/todo.md` 中的脱敏实施记录；不保存真实财务数据或认证信息。

## P10：修复相同数据被误判为冲突

- [x] **T53：先写钱包内容等价与差异计数回归测试**
  - 依赖：T39C。
  - 工作：使用虚构钱包复现对象字段顺序不同、账户／流水数组顺序不同、仅同步元数据不同、当前账户与墓碑混算的问题。
  - Acceptance：相同财务内容的测试在修复前按预期失败；真实金额、删除状态或标签变化仍被识别为差异；不连接真实 Firebase。
  - Verify：`npm test -- --run tests/domain/merge/merge.test.ts tests/services/sync/sync-machine.test.ts`。
  - Files：`tests/domain/merge/merge.test.ts`、`tests/services/sync/sync-machine.test.ts`。
  - 实施记录：失败测试已复现对象字段顺序、数组顺序、metadata-only 和墓碑混算问题；修复前共 6 项断言按预期失败。

- [x] **T54：实现唯一的钱包内容比较规则**
  - 依赖：T53。
  - 工作：在 `domain/merge` 中按稳定 ID 和明确业务字段比较账户、流水、标签、汇率与删除状态；同步状态机复用该规则并移除自身的 JSON 序列化比较。
  - Acceptance：属性顺序、数组顺序、revision、钱包更新时间和设备 ID 不产生假冲突；金额、名称、流水、汇率、标签和删除状态的真实变化仍产生差异。
  - Verify：`npm test -- --run tests/domain/merge/merge.test.ts tests/services/sync/sync-machine.test.ts`；`npm run lint`。
  - Files：`src/domain/merge/diff.ts`、`src/services/sync/sync-machine.ts`、`tests/domain/merge/merge.test.ts`、`tests/services/sync/sync-machine.test.ts`。
  - 实施记录：领域层按稳定 ID 和明确业务字段比较账户、流水、标签、汇率与删除状态；同步状态机已移除属性顺序敏感的整钱包 JSON 比较。

- [x] **T55：先写相同内容自动对齐同步基线测试**
  - 依赖：T54。
  - 工作：复现本机与云端财务内容相同但 revision、updatedAt、updatedBy 和 localDirty 不同的启动场景。
  - Acceptance：测试要求返回 clean、保存云端当前 revision 为本机基线并清除无效 dirty；真实内容不同仍不写本机。
  - Verify：`npm test -- --run tests/services/sync/sync-coordinator.test.ts tests/services/sync/sync-machine.test.ts`。
  - Files：`tests/services/sync/sync-coordinator.test.ts`、`tests/services/sync/sync-machine.test.ts`。
  - 实施记录：回归测试锁定财务内容一致但 revision、updatedAt、updatedBy 和 localDirty 不同的场景，并要求清除无效 dirty。

- [x] **T56：实现相同内容的同步基线对齐**
  - 依赖：T55。
  - 工作：仅在领域比较确认财务内容一致时，用云端当前 revision 更新本机钱包与 sync-meta；保留真实差异的冲突路径。
  - Acceptance：metadata-only 差异不弹冲突且后续上传不会因旧 baseRevision 再次冲突；不得覆盖任何不同的财务内容。
  - Verify：`npm test -- --run tests/services/sync/sync-coordinator.test.ts tests/services/sync/sync-machine.test.ts tests/services/sync/manual-sync.test.ts`；`npm run lint`。
  - Files：`src/services/sync/sync-coordinator.ts`、`tests/services/sync/sync-coordinator.test.ts`。
  - 实施记录：仅在领域规则确认内容等价时对齐云端 revision 和 sync-meta；本机财务内容不同的冲突路径保持不变。

- [x] **T57：修正冲突页面的差异摘要**
  - 依赖：T54。
  - 工作：分别展示当前账户差异和删除记录差异，不再把墓碑数量写成“当前账户不同”。
  - Acceptance：22 个当前账户时，当前账户差异数不得超过 22；存在删除状态冲突时单独提示；真实差异按钮与安全确认流程保持不变。
  - Verify：`npm test -- --run tests/features/conflicts/conflict-dialog.test.tsx tests/domain/merge/merge.test.ts`；`npm run lint`。
  - Files：`src/features/conflicts/ConflictDialog.tsx`、`src/features/conflicts/conflict-presenter.ts`、`tests/features/conflicts/conflict-dialog.test.tsx`、`src/domain/merge/diff.ts`。
  - 实施记录：当前账户差异与删除记录差异已分别统计和展示；原有覆盖确认、合并和暂不处理流程未改变。

- [x] **T58：执行全量回归并构建 2.0.2 本地候选版**
  - 依赖：T56、T57。
  - 工作：运行全量单元测试、类型检查、网页构建和公开产物扫描；构建沿用正式签名的 2.0.2 APK 候选版，但不上传。
  - Acceptance：所有检查通过；应用 ID 与签名不变；构建产物不含真实财务数据、账号、密码、令牌或密钥。
  - Verify：`npm test -- --run`；`npm run lint`；`npm run build:pages`；`npm run check:public`；`npm run build:android-release`；`apksigner verify --print-certs`。
  - Files：`android/app/build.gradle`、`release/latest.example.json`、`scripts/build-android-release.mjs`；APK 与真实清单为 Git 忽略产物。
  - 实施记录：全量 118 个测试、TypeScript 检查、网页构建、公开产物扫描和 Android Release 构建通过；2.0.2 为 versionCode 9，正式签名与 2.0.1 相同。

- [x] **T59：审批点——发布修复网页与 2.0.2 APK**
  - 依赖：T58。
  - 工作：获得用户当次明确允许后，发布经过扫描的电脑／iPhone 网页、签名 APK 和更新清单。
  - Acceptance：iPhone 网页刷新后不再出现假冲突；安卓可通过 App 内更新覆盖安装；线上 APK 哈希、签名和清单一致；不公开任何财务数据或秘密。
  - Verify：线上网页冒烟测试；GitHub Release 资产校验；Pages 部署状态和公开 `latest.json` 校验。
  - Files：只发布已验证产物；不修改真实云端数据。
  - 实施记录：用户已明确允许发布；GitHub Release `v2.0.2` 与 Pages 提交 `96420e25ee6405df36bd30be0884173be2e67e28` 发布成功。线上 APK SHA-256 为 `2089c0edc1d45bffa6bb28c749f2732c120e3c7429ebe74a8e51db8b10971db3`，与本地候选版及公开 `latest.json` 一致；Pages 状态为 `built`，网页冒烟测试通过，未修改真实云端财务数据。

## Tasks 阶段验收条件

本清单只有在用户明确回复“批准 Tasks，开始 Implement”或提出修改并完成修订后才算通过。本次假冲突修复从 T53 开始实施，不重做历史任务；T59 的公开发布仍需单独获得当次允许。
