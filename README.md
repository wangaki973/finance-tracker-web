# 极简钱包（Finance Tracker）

极简钱包是一款本地优先的个人财务记录工具，同时支持电脑网页和 Android App。账户、余额、流水和汇率首先可靠保存在当前设备；登录账号只比较本机与云端数据，不会自动用云端覆盖本机记录。

## 在线使用

- 网页版：<https://wangaki973.github.io/finance-tracker-web/>
- Android 安装包：见仓库的 [Releases](https://github.com/wangaki973/finance-tracker-web/releases)

## 当前能力

- 流动资金、赚钱、理财和个人资料 4 个页面。
- CNY、USD、HKD 三币种账户，以及折算为人民币的总资产。
- 总资产眼睛按钮，可隐藏或显示金额。
- 新增、改名、删除账户，快速加减和直接修改余额。
- Firebase 邮箱登录、注册和密码重设。
- 明确分开的「上传本机数据到云端」与「从云端下载到本机」。
- revision 并发保护、冲突预览、确定性合并和最近 10 份快照。
- JSON 本地备份导出与快照恢复。
- 网页离线缓存；Android App 使用本地打包资源。

## 数据安全原则

- 编辑时先完成本机 IndexedDB 事务，再更新页面。
- 登录、云端监听和失败重试都不得静默覆盖本机数据。
- 云端路径固定为 `wallets/{uid}`，Firestore 规则限制用户只能访问自己的文档。
- `.env.local`、真实财务数据、APK、签名密钥和备份文件不得提交到公开仓库。
- 发布网页前必须通过公开产物扫描。

## 本地开发

```bash
git clone https://github.com/wangaki973/finance-tracker-web.git
cd finance-tracker-web
npm install
npm run dev
```

复制 `.env.example` 为 `.env.local`，填写 Firebase Web App 配置。Firebase Authentication 需要启用邮箱／密码，Firestore 需要使用仓库中的 `firestore.rules`。

## 测试与构建

```bash
npm run lint
npm test -- --run
npm run test:integration
npm run test:e2e
npm run build
npm run build:pages
npm run check:public
```

- `test:integration`：使用本地 Firestore Emulator 验证权限和并发 revision。
- `test:e2e`：使用本地 Auth／Firestore Emulator 和两个浏览器会话验证完整同步流程。
- `build`：生成根路径资源，用于 Android 本地打包。
- `build:pages`：生成 GitHub Pages 子路径资源。
- `check:public`：扫描 `dist`，发现秘密、真实备份或本机路径即失败。

这些测试不应登录真实 Firebase，也不应使用真实邮箱或财务数据。

## 发布边界

`npm run publish` 会先构建并扫描，再调用 GitHub CLI 写入 `gh-pages`。这是公开外部操作，必须在用户明确批准当次发布后才能执行；日常开发和测试不得自动发布。

Android 签名密钥、APK 发布和手机迁移也有独立审批点，详见 [`tasks/todo.md`](tasks/todo.md) 与 [`specs/001-finance-rebuild/spec.md`](specs/001-finance-rebuild/spec.md)。
