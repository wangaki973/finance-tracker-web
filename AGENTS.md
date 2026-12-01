# 我的钱包项目开发规则

## 强制开发流程

本项目采用规格驱动开发（Spec-Driven Development，SDD）。任何新增功能、行为变化或大规模重构必须依次完成并获得用户批准：

1. Capability Map：确认现有能力、风险和保留范围。
2. Spec：写清需求、非目标、数据合同和验收条件。
3. Plan：确定模块边界、依赖、迁移和验证方案。
4. Tasks：拆成可验证的小任务并标记审批点。
5. Implement：严格按已批准 Tasks 实施，测试通过后逐项勾选。

需求发生实质变化时必须回到 Spec，不得在 Implement 阶段自行扩大范围。公开发布、真实云端写入、签名密钥、APK 发布和手机卸载始终需要当次明确批准。

## 数据安全

- 不得提交或公开真实财务数据、密码、令牌、OAuth 授权码、`.env.local`、备份文件或签名密钥。
- 所有财务编辑必须先可靠写入本机，再更新界面。
- 登录或监听不得静默覆盖本机数据。
- 上传和下载必须方向明确；覆盖前需要快照和用户确认。
- 删除账户使用墓碑标记，避免跨设备合并时复活或丢失删除信息。
- 测试优先使用本地 Firebase Emulator 和虚构数据。

## 代码与测试

- TypeScript／React 使用 2 空格缩进，新增代码注释使用中文。
- 领域规则放在 `src/domain`，存储适配放在 `src/data`，编排放在 `src/services`，界面按 `src/features` 拆分。
- 每个任务先补测试或验收证据，再实现最小变更。
- 提交前至少运行受影响测试和 `npm run lint`；跨模块改动运行全量单元测试与构建。
- 使用 Conventional Commits，单个任务形成可回滚提交。

## 常用命令

```bash
npm run lint
npm test -- --run
npm run test:integration
npm run test:e2e
npm run build
npm run build:pages
npm run check:public
```

公开发布只能在用户批准后执行 `npm run publish`。
