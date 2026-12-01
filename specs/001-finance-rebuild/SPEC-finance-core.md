# Spec：finance-core

## Objective

建立与界面和存储方式解耦的财务领域核心，完整保留分组、分类、账户、余额和流水能力。所有金额变更必须确定、可测试，并产生可追溯流水。

## Tech Stack

- TypeScript 5.8 严格类型。
- 纯函数领域模块，不直接依赖 React、Firebase、Capacitor 或 `localStorage`。
- 金额延续两位小数规则；本轮不引入新的金额计算依赖。

## Commands

```bash
npm run lint
npm test -- --run src/domain
npm run build
```

## Project Structure

```text
src/domain/finance/       财务类型、模型版本、命令和纯计算
src/features/accounts/    账户管理与记账界面
tests/domain/finance/     领域单元测试
```

## Code Style

```ts
export function applyBalanceChange(state: FinanceState, command: BalanceChange): FinanceState {
  if (!Number.isFinite(command.amount) || command.amount === 0) return state;
  return createNextState(state, command);
}
```

- 文件使用 kebab-case，React 组件使用 PascalCase，函数和变量使用 camelCase。
- 领域函数不产生隐藏副作用；时间和 ID 由调用方注入，保证测试可重复。
- 新增或修改的代码注释使用中文。

## Testing Strategy

- 单元测试覆盖新增、改名、删除、快速加减、目标余额、非法金额和流水生成。
- 验证所有命令不修改输入对象。
- 测试两位小数、负余额和不存在账户等边界。

## Boundaries

- Always：验证输入；保留稳定 ID；余额变化生成流水；更新实体时间。
- Ask first：改变固定分组或分类；改变负余额规则；引入金额计算库。
- Never：在领域层读取网络、浏览器存储或环境变量；硬编码真实财务数据。

## Success Criteria

- 产品总规格 FR-1 全部通过自动化测试。
- 相同输入产生相同结果，时间和 ID 除外且均可注入。
- 现有账户及流水能够无损转换为新领域模型。

## Open Questions

- 无。预算、报表和自动账单导入明确不在本模块范围。
