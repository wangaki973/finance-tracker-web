# Spec：asset-summary

## Objective

基于 `finance-core` 提供人民币、美元和港币汇总，恢复分组总额与个人资料页总资产，并提供仅当前设备生效的隐藏开关。

## Tech Stack

- TypeScript 纯计算函数。
- React 19 展示组件。
- 汇率由用户手动维护，不调用第三方汇率 API。

## Commands

```bash
npm run lint
npm test -- --run src/domain/summary src/features/summary
npm run build
```

## Project Structure

```text
src/domain/summary/       汇率校验与汇总计算
src/features/summary/     总资产、汇率设置和隐藏开关界面
tests/domain/summary/     汇总计算单元测试
```

## Code Style

```ts
export function convertToCny(amount: number, currency: Currency, rates: FxRates): number {
  return currency === "CNY" ? amount : amount * rates[currency];
}
```

- 汇总计算不读取 UI 状态。
- 展示格式化与内部数值计算分离。

## Testing Strategy

- 覆盖三种币种、零值、负值、两位小数和多账户求和。
- 组件测试眼睛按钮的显示、隐藏和无障碍标签。
- 验证隐藏状态不进入云端财务数据。

## Boundaries

- Always：分类显示原币；分组和总资产折算人民币；校验汇率为有效正数。
- Ask first：增加新币种；改变总资产包含范围；增加自动汇率。
- Never：将隐藏偏好同步到 Firebase；用格式化字符串参与计算。

## Success Criteria

- 产品总规格 FR-2 全部通过。
- 截图所示账户结构可正确汇总。
- 刷新当前设备后隐藏状态保留，另一设备不受影响。

## Open Questions

- 无。自动实时汇率不在本轮范围。
