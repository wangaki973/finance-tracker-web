# 我的钱包整体重构技术计划

- 计划版本：0.1
- 状态：已由用户批准
- 日期：2026-09-17
- 对应规格：`specs/001-finance-rebuild/`
- 当前阶段：Tasks；等待任务清单审批

## 追加计划：VPN 切换时保持登录（2026-10-06）

- 状态：已由用户批准，T46–T50 已实施；T51 等待单独发布允许
- 对应规格：`SPEC-identity.md` 的“会话持久化补正”和 `SPEC-cloud-sync.md` 的离线验收标准
- 范围：只修复认证会话与离线同步状态，不改变 Firebase、数据结构、财务数据或现有上传／下载方向

### 目标行为

1. 用户成功登录一次后，重开 App 仍保持登录。
2. 关闭 VPN 时，App 继续显示本机数据和已登录账号，只把云同步标记为离线。
3. 打开 VPN 后，用户可直接上传或下载，不再次输入账号、密码或验证码。
4. 只有主动退出、清除 App 数据或服务端撤销会话时才重新登录。

### 技术方案

1. **建立认证初始化屏障**
   - 把当前未等待的 `setPersistence` 改成可等待、可捕获错误的初始化流程。
   - 注册认证监听器、登录、注册和启动云端读取前，必须先完成浏览器本地会话持久化初始化。
   - 延迟注册监听器时提供可靠的取消机制，避免组件卸载后继续回调。

2. **分离登录状态与云端网络状态**
   - Firebase／Firestore 暂时不可访问时，只更新同步状态，不修改已经恢复的用户身份。
   - 云端初始化读取失败时保留当前用户、本机钱包和同步元数据；网络类错误进入 `offline-pending`，其他错误显示可恢复提示。
   - 不增加自动上传或自动覆盖；VPN 恢复后继续使用现有手动上传、下载入口。

3. **补充回归测试**
   - 验证认证监听器一定在持久化初始化完成后注册。
   - 验证持久化初始化失败会被捕获，不产生未处理 Promise 拒绝或闪退。
   - 验证云端离线不会清空用户、本机钱包或要求重新登录。
   - 验证恢复网络后，上传／下载复用当前会话。

4. **构建与真机验证**
   - 运行类型检查、相关单元测试、全量测试和网页／安卓构建。
   - 在安卓真机按“登录 → 关闭 VPN → 重开 App → 打开 VPN → 手动上传或下载”的顺序验收。
   - 修复版沿用当前应用 ID 和正式签名，以便通过 App 内更新安装；发布仍属于单独审批动作。

### 预计修改范围

```text
src/lib/firebase.ts                         认证持久化初始化屏障
src/services/auth/                         可测试的会话初始化逻辑
src/app/App.tsx                            离线同步失败与登录状态解耦
tests/services/auth/                       初始化顺序和失败回归测试
tests/services/sync/ 或 tests/app/         离线保留会话回归测试
```

不新增运行时依赖，不修改 Firestore 文档，不保存明文密码，不读取或写入真实云端财务数据。

### 风险与处理

- **本地 App 数据被系统或用户清除**：Firebase 本地会话也会被删除，此时无法保持登录；这是明确例外。
- **账号被服务端撤销或密码安全策略使令牌失效**：必须重新登录，不能绕过 Firebase 安全机制。
- **VPN 关闭时 Firebase 不可达**：只能保证本机使用和会话保留，不能保证云同步成功；界面必须明确显示离线。

### 验证检查点

1. 认证与离线回归测试全部通过。
2. 全量测试、TypeScript 检查、网页构建和 Android 构建通过。
3. 真机关闭 VPN 后重开 App 不出现登录页、不闪退。
4. 真机重新开启 VPN 后，无需登录即可执行上传或下载。

## 追加计划：修复相同数据被误判为冲突（2026-11-10）

- 状态：Spec、Plan、Tasks 均已批准；T53–T58 已实施，T59 等待单独发布允许
- 对应规格：`SPEC-cloud-sync.md` 的“假冲突修复”
- 范围：修复钱包内容比较、同步基线对齐和冲突摘要；不改变云端结构、合并决策或真实数据

### 技术方案

1. **建立唯一的领域比较规则**
   - 在 `src/domain/merge/` 内提供钱包内容与账户内容的显式比较函数。
   - 按稳定 ID 排序后比较账户和流水；逐字段比较业务内容，忽略对象属性顺序、数组顺序和钱包同步元数据。
   - 启用／删除状态属于业务内容；仅时间戳不同但业务结果相同不制造冲突。

2. **同步状态机复用领域规则**
   - `src/services/sync/` 只调用领域比较合同，不再自行 `JSON.stringify` 钱包。
   - 财务内容相同但云端 revision 更新时，由协调器安全保存云端同步基线并清除无效 dirty 标记，避免下一次上传再次冲突。
   - 财务内容真正不同的现有冲突分支保持不变。

3. **修正冲突摘要**
   - 当前有效账户差异和删除记录差异分别统计。
   - UI 不再把墓碑记录算成“当前账户不同”；真实删除冲突仍明确提示。

4. **测试与验证**
   - 先增加能够复现属性顺序、数组顺序、metadata-only 和墓碑计数问题的失败测试。
   - 运行合并、同步、冲突 UI 测试，再运行全量单元测试、类型检查和网页构建。

### 模块边界与依赖

```text
ConflictDialog（展示） ──> domain/merge 比较结果
SyncCoordinator（编排） ──> domain/merge 内容等价规则
domain/merge（领域规则） ──> finance 类型与汇总纯函数
```

- 不新增依赖、数据库字段或兼容层。
- 比较规则只保留一份，UI 与同步服务不得复制实现。
- 预计修改：`src/domain/merge/`、`src/services/sync/`、`src/features/conflicts/` 及对应测试，每个任务不超过 5 个文件。

### 风险与控制

- 若错误地忽略真实业务字段，可能漏报冲突；因此账户、流水、标签、汇率和删除状态均有正反例测试。
- 同步基线对齐只能在财务内容等价时执行；任何真实内容差异仍暂停并等待用户决定。
- 不使用真实 Firebase 或真实财务数据验证，全部采用虚构状态。

### 验证检查点

1. 相同内容不同顺序返回 clean，不再打开冲突页面。
2. revision 不同但内容相同后，本机基线对齐云端 revision。
3. 金额或删除状态不同仍返回 conflict。
4. 差异摘要不再出现当前账户数小于“当前账户差异数”的矛盾。

## 1. 计划目标

在不清空现有 Firebase 数据、不硬编码真实财务数据的前提下，重构现有 React／Capacitor 项目，交付：

1. 可靠且可测试的财务领域模型。
2. 可迁移、可备份、可恢复的本地数据层。
3. 与财务数据解耦的 Firebase 认证。
4. 方向明确的“上传本机数据到云端”和“从云端下载到本机”。
5. 遇到不同版本时暂停并进入冲突处理，不再静默覆盖。
6. 继续可用的电脑网页。
7. 打包本地资源、支持离线启动和 App 内检查更新的传统安卓 APK。

## 2. 现状审计结论

### 2.1 可保留内容

- React 19、Vite 7、TypeScript 5.8、Firebase 12.19 和 Capacitor 8.3 可继续使用。
- 现有应用 ID `com.myfinance.tracker`、固定分类、界面视觉、Firebase 项目、Firestore 路径 `wallets/{userId}` 和本地键 `finance-tracker::wallet-v2` 都作为兼容输入保留。
- 现有账号卡片、快捷记账、汇率设置和总资产界面可逐步迁移，不需要整体丢弃 UI。

### 2.2 必须替换内容

- `App.tsx` 中由多个 `useEffect` 隐式编排的认证、云端读取和自动写入。
- 登录后“云端存在即直接覆盖本地”的逻辑。
- 用整份 `updatedAt` 判断一切冲突的旧模型。
- Capacitor 正式配置中的远程 `server.url`。
- 只有状态显示、没有方向明确上传／下载操作的同步面板。
- 与真实项目不符的 README。

### 2.3 APK 签名现状

- 当前本地 APK：`versionCode 6`、`versionName 1.5`。
- 当前 APK 使用 Android Debug 证书，SHA-256 指纹为 `f88f686e…e3926611`。
- 项目没有专用发布签名配置。
- 计划采用专用发布密钥，因此重构版与当前 Debug APK 大概率不能直接覆盖安装。正式切换前必须先上传云端、导出 JSON 备份，再进行一次卸载旧版和安装新版。此后所有更新固定使用同一发布密钥。

## 3. 总体架构

```text
React 界面
  │
  ├── 财务命令／汇总查询 ──> finance-core / asset-summary
  │
  ├── 本地仓库 ───────────> IndexedDB + 旧 localStorage 迁移
  │
  ├── 认证网关 ───────────> Firebase Authentication
  │
  ├── 同步协调器 ─────────> Firestore 事务 + 冲突合并器
  │
  └── 平台适配器
       ├── Web：GitHub Pages
       └── Android：Capacitor 本地资源 + 原生更新插件
```

### 3.1 设计原则

- 本地优先：所有编辑先可靠写入本地，再标记为“待上传”。
- 方向明确：上传和下载是两个不同命令，不使用一个按钮隐式决定覆盖方向。
- 无静默覆盖：任何一侧有未处理修改时，另一侧的新版本只能触发提示或冲突页面。
- 先备份再替换：迁移、合并、上传覆盖和下载覆盖都先创建快照。
- 乐观并发：云端写入携带期望版本，版本不一致则终止写入并提示冲突。
- 平台隔离：财务与同步逻辑不依赖 Android；只有 APK 下载和安装放在原生插件中。

## 4. 目标目录结构

```text
src/
├── app/
│   ├── App.tsx                    页面组合与依赖装配
│   └── platform.ts                Web／Android 平台识别
├── domain/
│   ├── finance/                   数据类型、财务命令、迁移目标
│   ├── summary/                   汇率与资产汇总纯函数
│   └── merge/                     差异检测、合并、删除标记
├── data/
│   ├── local/                     IndexedDB、旧键迁移、快照
│   └── cloud/                     Firestore 文档映射与事务
├── services/
│   ├── auth/                      Firebase 认证网关
│   ├── sync/                      显式同步状态机与协调器
│   └── update/                    版本清单与平台更新网关
├── features/
│   ├── accounts/                  账户与记账
│   ├── summary/                   总资产与汇率
│   ├── auth/                      登录、注册、重设密码
│   ├── sync/                      上传、下载和同步状态
│   ├── conflicts/                 冲突摘要、预览和决策
│   ├── backup/                    快照、恢复和导出
│   └── update/                    检查更新和下载进度
├── components/ui/                 通用基础组件
└── main.tsx                       启动入口

tests/
├── domain/                        纯函数单元测试
├── data/                          本地存储与迁移测试
├── services/                      认证、同步、更新测试
├── integration/                   Firebase Emulator 集成测试
└── e2e/                           浏览器关键流程

android/app/src/main/java/com/myfinance/tracker/update/
                                      安卓更新插件
release/
├── latest.example.json               版本清单示例
└── README.md                          签名与发布说明，不含秘密
```

## 5. 数据模型与迁移

### 5.1 新模型

采用 `schemaVersion: 3`，继续用单钱包文档以降低成本和迁移复杂度：

```ts
type FinanceStateV3 = {
  schemaVersion: 3;
  revision: number;
  updatedAt: string;
  updatedBy: string;
  accounts: AccountV3[];
  transactions: TransactionV3[];
  labels: FinanceLabels;
  fxRates: FxRates;
};

type AccountV3 = Account & {
  updatedAt: string;
  deletedAt: string | null;
};

type SyncMeta = {
  deviceId: string;
  baseRevision: number | null;
  localDirty: boolean;
  lastSyncedAt: string | null;
};
```

说明：

- `revision` 是云端整份钱包的并发版本，每次成功云写入加 1。
- `updatedBy` 使用随机设备 ID，不记录用户隐私设备名称。
- 账户删除使用 `deletedAt`，合并后仍保留标记，界面不显示已删除账户。
- 流水不可就地修改；合并时按稳定 ID 去重。
- 标签和汇率仍使用整份状态 `updatedAt` 选择较新版本。

### 5.2 本地存储

采用原生 IndexedDB，不增加运行时存储依赖：

- 数据库：`finance-tracker`。
- `wallet`：当前 `FinanceStateV3`。
- `sync-meta`：设备 ID、基线版本和待上传标记。
- `snapshots`：最近 10 份快照。

`localStorage` 仅继续保存界面偏好，例如总资产隐藏状态。旧的 `finance-tracker::wallet-v2` 在迁移成功后保留一个发布周期，不立即删除。

### 5.3 迁移步骤

1. 读取旧键原始字符串，但不修改。
2. 校验可解析性；失败则展示恢复提示，禁止写空白状态。
3. 以旧状态 `updatedAt` 补齐账户 `updatedAt`，增加 `deletedAt: null`、`revision: 0` 和 `schemaVersion: 3`。
4. 写入 IndexedDB 临时记录并重新读取校验。
5. 创建“v2 迁移前”快照。
6. 原子切换当前记录。
7. 保留旧键，直到新版完成真机验收和一次发布周期。

### 5.4 云端兼容

- 读取现有 `wallets/{uid}`，缺少 `schemaVersion` 时按旧版处理。
- 首次需要写入 v3 前，在当前设备保存云端原始快照。
- 不做后台批量迁移；只迁移当前登录用户自己的文档。
- 不改变文档路径，避免另建收费或复杂后台。

## 6. 同步状态机与手动操作

### 6.1 状态

```text
local-only
auth-loading
cloud-checking
clean
local-dirty
cloud-newer
conflict
uploading
downloading
offline-pending
error
```

界面将这些内部状态映射为简明中文，不直接显示技术名。

### 6.2 登录流程

1. 认证成功只提供用户身份，不读写财务数据。
2. 同步协调器分别加载本地状态、同步元数据和云端状态。
3. 根据 Spec FR-5 的四种分支判断：自动采用无冲突结果，或进入冲突页面。
4. 在用户做出决策前，不注册会覆盖本地的实时回调，不写云端。

### 6.3 本地编辑

1. 财务命令生成下一状态。
2. 先写 IndexedDB，成功后更新界面。
3. 设置 `localDirty: true`。
4. 显示“本机有未上传修改”和“上传本机数据到云端”按钮。
5. 不自动覆盖云端；用户可以主动上传。

### 6.4 上传本机数据到云端

1. 读取云端当前文档。
2. 若云端 revision 等于本地 `baseRevision`，在 Firestore 事务中写入本地状态并将 revision 加 1。
3. 若云端为空且本地存在数据，确认后创建 revision 1。
4. 若 revision 不一致，终止事务并进入冲突预览。
5. 成功后更新本地 `baseRevision`、清除 `localDirty` 并显示上传时间。

Firestore Web／移动 SDK 的事务会在文档并发修改时自动重试，但离线时事务会失败，因此离线上传保持 `offline-pending`，不会假装成功。

### 6.5 从云端下载到本机

1. 读取云端当前文档。
2. 本地无未上传修改时，创建本地快照后写入云端版本。
3. 本地有未上传修改时进入冲突预览。
4. 成功后将 `baseRevision` 更新为云端 revision，清除待处理提示。

### 6.6 云端变化监听

- 登录且完成初始决策后才监听云端。
- 本地干净时，提示“云端有新版本”，由用户点击下载；不静默替换当前页面。
- 本地有修改时，直接标记为冲突，停止上传。
- 监听只负责发现变化，不直接写本地或云端。

### 6.7 冲突合并

1. 保存本地与云端快照。
2. 按账户 ID、账户 `updatedAt`、流水 ID 和删除标记执行纯函数合并。
3. 展示合并前后账户数、流水数、总资产和主要差异。
4. 用户确认后先写本地，再通过带 revision 校验的事务上传。
5. 事务期间云端再次变化则取消提交，重新生成预览。

## 7. 认证方案

- 将 Firebase SDK 包装为 `AuthGateway`，React 表单不直接调用 SDK。
- 保留邮箱注册、登录、退出和本地会话。
- 增加 `sendPasswordResetEmail`，只提示请求结果，不泄露账号是否存在的额外信息。
- 认证成功不代表同步成功；账号状态和数据同步状态分开显示。
- `.env.local` 继续不提交，`.env.example` 只保留变量名。

## 8. 界面改造

### 8.1 保持不变

- 四个底部导航。
- 当前卡片布局和浅色视觉。
- 点击账户名称改名、点击金额记账。
- 总资产眼睛、手动汇率和中英文底部文案。

### 8.2 新增或调整

- 个人资料页增加同步卡片：账号、状态、本机更新时间、云端更新时间。
- 显示两个主操作：“上传本机数据到云端”“从云端下载到本机”。
- 本机有修改时突出上传按钮；云端有新版本时突出下载按钮。
- 增加冲突对比对话框和四个决策入口。
- 增加“数据备份与恢复”和 JSON 导出。
- 增加“检查更新”、当前版本、下载进度和更新说明；电脑网页隐藏 APK 安装操作。
- 删除 PWA 作为安卓安装主路径的提示；电脑网页仍可保留浏览器离线支持。

## 9. 传统 APK 与 App 内更新

### 9.1 本地资源 APK

- 从 `capacitor.config.ts` 删除正式 `server.url`。
- `npm run build` 后执行 `npx cap sync android`，将 `dist` 写入 APK 资源。
- 在原生环境不注册 Service Worker，避免与 APK 内置资源版本冲突。
- Firebase 不可访问时正常进入本地模式。

### 9.2 版本清单

GitHub Pages 发布公开 JSON：

```json
{
  "versionName": "2.0.0",
  "versionCode": 7,
  "minimumVersionCode": 7,
  "apkUrl": "https://github.com/.../releases/download/v2.0.0/my-wallet-2.0.0.apk",
  "sha256": "...",
  "notes": ["修复登录覆盖本地数据", "增加手动上传和下载"]
}
```

清单只含版本信息，不含 Firebase 令牌、财务数据或签名秘密。

### 9.3 原生更新插件

使用 Capacitor 官方自定义插件机制，在 Android Java 层实现：

1. 返回应用当前 `versionCode`／`versionName`。
2. 下载 APK 到应用缓存目录并上报进度。
3. 使用 `MessageDigest` 计算 SHA-256。
4. 使用现有 FileProvider 生成受控 URI。
5. 检查是否允许当前应用安装未知来源应用；必要时打开系统设置页。
6. 使用安卓系统安装 Intent 打开确认界面。
7. 安装取消、下载失败或校验失败时清理临时 APK，不影响钱包数据。

不采用远程 `server.url`，也不依赖未经审计的第三方热更新插件。Capacitor 官方支持通过 Plugin API 添加 Java 原生能力，符合当前工程结构。

### 9.4 签名与一次性切换

1. 在用户批准的 Implement 任务中创建专用发布密钥。
2. 密钥与密码存放在 Git 忽略的私密位置，并生成离线备份说明。
3. 新发布从 `versionCode 7`、`versionName 2.0.0` 开始。
4. 切换前：手机主动上传 → 电脑确认云端 → 导出 JSON → 记录 Firebase 更新时间。
5. 若设备上的 1.5 使用 Debug 签名，则卸载 1.5 并安装 2.0.0；登录后只从已确认云端恢复。
6. 此后版本只递增 versionCode，并使用同一发布密钥，可从 App 内下载后覆盖安装。

## 10. 电脑网页与发布

- 电脑网页和 APK 共用 `src` 业务代码，通过平台适配器控制更新功能。
- GitHub Pages 继续使用 `/finance-tracker-web/` 基础路径。
- PWA Service Worker 仅在普通 Web 环境启用；导航采用 network-first，带哈希资源采用 cache-first。
- Android 覆盖升级时必须从旧缓存未命中的 APK 本地入口启动，并清理遗留的 Service Worker 与 Cache Storage；该兼容清理不得触碰 `localStorage`、IndexedDB 或认证状态。
- 发布脚本增加敏感信息检查和构建产物列表，但不改变现有公开仓库地址。
- 网页发布、Firebase 规则发布、GitHub Release 上传均在执行前单独征求允许。

## 11. 测试与工具计划

### 11.1 新增开发依赖

计划在 Implement 阶段经任务批准后加入：

- Vitest：TypeScript 单元与集成测试。
- React Testing Library 与 jsdom：关键界面行为。
- fake-indexeddb：本地迁移和快照测试。
- Playwright：一个 Chromium 关键路径端到端测试。

均为本地开源工具，不产生服务费用。Firebase Emulator 使用官方本地模拟器，不访问真实财务数据。

### 11.2 测试金字塔

- 纯函数单元测试：财务命令、汇总、迁移、合并、版本比较。
- 仓库测试：IndexedDB 成功和故障路径。
- 服务测试：认证错误、同步状态机和版本清单。
- Firebase Emulator 集成测试：权限、revision 事务、并发冲突。
- React 组件测试：上传／下载方向、冲突确认、隐藏总资产。
- Web E2E：登录前本地记录 → 登录 → 冲突 → 合并 → 上传。
- Android 构建与真机手测：离线启动、APK 下载、校验、安装。

### 11.3 标准命令

计划补齐并稳定以下命令：

```bash
npm run dev
npm run lint
npm test -- --run
npm run test:integration
npm run test:e2e
npm run build
npm run build:pages
npx cap sync android
cd android && ./gradlew test assembleDebug
```

发布命令不纳入普通验证，避免误发布。

## 12. 实施依赖图与顺序

```text
P0 保护当前基线与建立测试框架
 │
 ├── P1 finance-core ──┬── P2 asset-summary
 │                     └── P3 local-storage
 └── P4 identity
                         │
 P3 + P4 + finance-core ─┴──> P5 cloud-sync
                                  │
                     P2 + P5 ─────┼──> P6 desktop-web
                                  └──> P7 android-delivery
                                             │
                                             └──> P8 安全迁移与发布验收
```

### P0 基线保护与测试脚手架

- 记录当前文件、构建结果、APK 指纹和关键页面截图。
- 在不包含 `.env.local`、构建产物和真实数据的前提下建立可回滚 Git 基线。
- 增加测试命令和最小冒烟测试。
- 检查点：旧版仍能构建；秘密扫描无异常；基线可恢复。

### P1 `finance-core`

- 建立 v3 类型和纯函数财务命令。
- 迁移账户界面调用，但暂不改变数据来源。
- 检查点：领域测试通过；现有记账行为不变。

### P2 `asset-summary`

- 抽离汇率和汇总计算。
- 恢复总资产与隐藏状态测试。
- 检查点：三币种结果和现有页面一致。

### P3 `local-storage`

- 建立 IndexedDB 仓库、v2 迁移、快照、恢复和导出。
- 检查点：损坏数据不会被空白覆盖；迁移可重复；重启仍有数据。

### P4 `identity`

- 抽离 AuthGateway，增加密码重设。
- 检查点：认证不会直接改变钱包；错误状态有中文反馈。

### P5 `cloud-sync`

- 建立同步状态机、手动上传／下载、revision 事务、监听提示和冲突合并。
- 检查点：用户原始故障场景回归测试通过；双端并发不静默覆盖。

### P6 `desktop-web`

- 整合网页平台适配、Service Worker 和发布前扫描。
- 检查点：生产构建、本地预览和电脑关键流程通过。
- 实际发布暂停等待用户允许。

### P7 `android-delivery`

- 删除远程 `server.url`，实现原生更新插件和发布签名配置。
- 检查点：飞行模式启动；Debug APK 构建；假版本清单流程通过。
- 创建密钥、请求安装权限和上传 APK 前分别告知用户。

### P8 安全迁移与发布验收

- 先发布兼容新版网页，再确认手机云端数据与 JSON 导出。
- 构建签名 2.0.0 APK，完成一次性安装切换。
- 发布只含编译产物、版本清单和 APK 的公开内容。
- 用 2.0.1 测试 App 内升级到下一版本，确认签名链真正可用。

## 13. 可并行与必须串行

### 可并行

- `finance-core` 与 `identity`。
- `asset-summary` 与 `local-storage`，但都依赖 `finance-core` 的稳定接口。
- `desktop-web` 与 `android-delivery`，但都依赖 `cloud-sync` 验收通过。
- 单元测试可随对应模块同步编写。

### 必须串行

- v2 迁移必须在 v3 模型稳定后实施。
- 冲突合并必须在本地快照完成后实施。
- 云端真实写入必须在 Emulator 测试通过后实施。
- APK 更新必须在固定签名方案后测试。
- 旧 APK 卸载必须在云端确认和 JSON 备份后进行。
- 正式发布必须在全部自动化检查与真机验证后进行。

## 14. 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| 旧本地数据解析失败 | 本机数据看似消失 | 保留原始字符串、禁止空白覆盖、提供导出和快照 |
| 旧 App 与新网页同时写云端 | v3 revision 被旧逻辑绕过 | 先发布兼容网页；切换期提示停止旧版本编辑；事务写入前校验完整模型 |
| Firestore 离线事务失败 | 上传无法完成 | 保留 localDirty，显示离线待上传，不伪报成功 |
| 单文档并发冲突 | 两端修改竞争 | revision 事务、冲突预览、人工选择 |
| Debug 与发布签名不同 | 新 APK 无法覆盖安装 | 云端确认 + JSON 导出后一次性卸载；以后固定发布密钥 |
| 签名密钥丢失 | 以后无法覆盖升级 | Git 外私密保存并做至少一份离线备份 |
| 安卓未知来源限制 | 无法进入安装 | 检测权限并引导打开系统设置，仍由用户确认 |
| GitHub Release 或 Pages 不可访问 | 更新失败 | 当前版本继续可用；支持稍后重试和手动下载备用链接 |
| IndexedDB 空间或写入失败 | 本地修改未保存 | 写成功后才更新 UI；错误提示；JSON 导出 |
| 测试或重构范围过大 | 延迟与回归 | 按模块垂直切片，每个检查点保持可构建 |

## 15. 阶段验证门禁

每个模块进入下一模块前必须满足：

1. 对应自动化测试通过。
2. `npm run lint` 和 `npm run build` 通过。
3. 没有读取或提交 `.env.local`、财务数据、认证令牌或签名秘密。
4. 规格未发生未记录的变化。
5. 涉及真实云端、公开发布、签名或手机卸载时，获得用户当次明确允许。

整体完成标准：

- Spec 的自动化和人工验收全部通过。
- 登录不再覆盖未处理的本地数据。
- 手机可手动上传，电脑可下载并看到修改。
- APK 离线可用，并成功完成一次 2.0.0 → 2.0.1 的 App 内更新演练。
- 现有云端数据、账号和主要 UI 功能保留。

## 16. 外部操作审批点

Plan 批准不等于自动授权以下操作，执行时仍会提前告知：

- 安装新的 npm 开发依赖。
- 连接 Firebase Emulator 以外的真实 Firebase。
- 修改或发布 Firestore Rules。
- 创建发布签名密钥以及选择其保存位置。
- 上传 GitHub Pages、版本清单或 GitHub Release。
- 让用户卸载手机旧 APK 或安装新 APK。

## 17. 参考依据

- Capacitor 8 官方文档：支持在现有 Web 项目中使用 Android 容器，并通过 Plugin API 添加 Java 原生能力。
- Firebase 官方事务文档：事务读取后写入；并发修改会重试；事务不会部分提交；离线时事务失败。
- Android 官方 FileProvider 与安装来源机制：APK 文件通过受控 URI 交给系统安装界面，最终安装由用户确认。

## 18. Plan 验收条件

本计划已于 2026-09-17 由用户批准。当前已进入 Tasks 阶段，仍不会直接开发。
