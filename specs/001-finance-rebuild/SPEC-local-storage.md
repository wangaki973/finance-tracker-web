# Spec：local-storage

## Objective

提供可靠的本地持久化、离线修改、旧数据迁移、自动快照和恢复能力，确保解析、迁移或同步失败时原始财务数据不会消失。

## Tech Stack

- 浏览器端存储适配器；具体采用 `localStorage`、IndexedDB 或组合方式在 Plan 中确定。
- TypeScript 运行时校验和版本化迁移。
- 安卓 WebView 与桌面浏览器共用接口。

## Commands

```bash
npm run lint
npm test -- --run src/data/local
npm run build
```

## Project Structure

```text
src/data/local/           存储接口、实现、迁移和快照仓库
src/domain/finance/       新旧模型转换目标
src/features/backup/      快照列表、导出和恢复界面
tests/data/local/         迁移、故障和恢复测试
```

## Code Style

```ts
export interface FinanceRepository {
  load(): Promise<LoadResult>;
  save(state: FinanceState): Promise<void>;
  createSnapshot(reason: SnapshotReason): Promise<Snapshot>;
}
```

- 存储细节通过接口隔离。
- 迁移函数按版本命名并保持幂等。
- 所有失败返回可识别错误，不静默降级为空数据。

## Testing Strategy

- 使用隔离存储模拟旧版 `finance-tracker::wallet-v2`。
- 覆盖损坏 JSON、空间不足、迁移中断、重复迁移、10 份快照上限和恢复。
- 验证重启后未同步修改仍存在。

## Boundaries

- Always：写入前校验；迁移前快照；失败时保留原文；恢复需要二次确认。
- Ask first：删除旧存储键；更换存储引擎；改变快照保留数量。
- Never：因解析失败写入空白默认值覆盖原数据；把密码或令牌放入财务快照。

## Success Criteria

- 产品总规格 FR-3、FR-7 与 5.3 全部通过。
- 旧版本地数据可重复迁移且不重复生成记录。
- 最近 10 份自动快照可查看和恢复。

## Open Questions

- 存储引擎的具体选择留到 Plan，以可靠性和最少新增依赖为准。
