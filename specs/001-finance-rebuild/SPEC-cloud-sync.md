# Spec：cloud-sync

## Objective

在安卓与电脑之间同步同一份钱包数据，支持方向明确的手动上传与下载，解决未登录本地数据在登录后被云端静默覆盖的问题，并对登录冲突和并发冲突提供可恢复的人工决策流程。

## Tech Stack

- Firebase Firestore 12.19，沿用 `wallets/{userId}` 权限边界。
- TypeScript 同步协调器和纯函数合并器。
- `identity` 提供用户身份，`local-storage` 提供本地状态和快照。

## Commands

```bash
npm run lint
npm test -- --run src/services/sync src/domain/merge
npm run build
firebase emulators:exec --only auth,firestore "npm test -- --run tests/integration/sync"
```

## Project Structure

```text
src/services/sync/        同步状态机、Firestore 网关和重试
src/domain/merge/         差异识别与确定性合并
src/features/sync/        上传本机、下载云端和同步状态界面
src/features/conflicts/   冲突摘要、预览和选择界面
tests/integration/sync/   模拟器集成测试
```

## Code Style

```ts
export type SyncDecision =
  | { type: "merge" }
  | { type: "keep-local" }
  | { type: "keep-cloud" }
  | { type: "defer" };
```

- 同步采用显式状态机，不用多个互相触发的 `useEffect` 隐式编排。
- 手动命令使用 `upload-local` 和 `download-cloud` 等方向明确的名称，不用无方向的 `sync` 表示覆盖动作。
- 合并器是纯函数；网络写入只在用户确认后执行。
- 错误必须保留原状态并返回可恢复结果。

## Testing Strategy

- 单元测试四种登录分支、手动上传、手动下载、账户与流水合并、删除标记和幂等性。
- Firestore 模拟器测试权限、并发写入、断网恢复与版本冲突。
- 端到端测试手机本地数据加已有云端数据的完整冲突流程。

## Boundaries

- Always：提供“上传本机数据到云端”和“从云端下载到本机”；比较前加载两侧；替换前双快照；冲突时暂停；写入后校验版本。
- Ask first：修改 Firestore 结构或规则；批量迁移真实云端数据；改变合并规则。
- Never：登录即自动覆盖；同步失败时清空本地；把其他用户文档暴露给当前用户。

## Success Criteria

- 产品总规格 FR-5、FR-6 与 5.1 至 5.3 全部通过。
- 用户报告的“登录后本地记录消失”场景有自动化回归测试。
- 手机端修改后可主动上传到云端，且电脑端能取得该修改。
- 上传和下载遇到对侧新版本时均先进入冲突预览，不静默覆盖。
- 任一失败路径中，本地和云端至少各有一份可恢复版本。
- 手机个人资料页的同步卡片采用纵向布局：状态标题、两行更新时间、上传按钮和下载按钮依次排列；按钮文字不得被挤成竖排，内容可滚动且不被底部导航遮挡。
- VPN 关闭或 Firebase 暂时不可达时，只把同步状态标记为离线，不改变登录状态，不清空本机数据，也不导致 App 退出。
- VPN 恢复后，云端操作复用已经保存在本机的登录会话；用户点击上传或下载即可同步，不需要再次输入账号信息。

### 假冲突修复（2026-11-10，已批准）

- 钱包是否一致必须按明确的财务字段比较，不得用属性顺序敏感的 `JSON.stringify` 结果判断。
- 账户和流水数组顺序不同、对象属性顺序不同，不得触发冲突。
- `revision`、钱包级 `updatedAt`、`updatedBy` 等同步元数据不同，但账户、流水、标签、汇率和删除状态相同时，判定财务内容一致。
- 财务内容一致但云端 revision 更新时，安全对齐本机同步基线，不弹出冲突，也不覆盖任何不同的财务内容。
- 账户名称、余额、币种、分组、分类、启用／删除状态、流水内容、标签或汇率真正不同时，仍必须进入冲突保护。
- 冲突摘要中的“当前账户差异”只统计当前有效账户；删除记录差异单独显示，不能出现 22 个当前账户却声称 26 个当前账户不同。
- 修复只作用于纯比较、同步基线对齐和差异展示；不修改 Firestore 结构，不批量迁移或读写真实财务数据。
- 自动化测试必须覆盖：字段顺序、数组顺序、仅同步元数据不同、真实金额不同、当前账户与删除记录分开计数。

## Open Questions

- 无。合并规则已经在产品总规格 FR-5 中批准待复核。
