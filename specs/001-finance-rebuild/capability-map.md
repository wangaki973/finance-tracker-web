# 我的钱包重构能力地图

- 状态：已由用户批准
- 确认日期：2026-09-17
- 最终产品形态：传统安卓 APK，并在 App 内提供“检查更新”
- 数据原则：保留现有 Firebase 账号、云端财务数据和现有可用功能

## 能力与依赖

```text
财务核心 ──┬──> 本地存储 ──┐
           └──> 资产统计    ├──> 云端同步与冲突保护 ──> 安卓交付与更新
账号系统 ───────────────────┘                    └──> 电脑网页
```

| 模块 ID | 能力 | 主要范围 | 依赖 |
|---|---|---|---|
| `finance-core` | 财务核心 | 分组、分类、账户、余额和记账流水 | 无 |
| `asset-summary` | 资产统计 | 多币种换算、分组总额、总资产、隐私开关 | `finance-core` |
| `local-storage` | 本地存储 | 离线使用、本地持久化、兼容迁移、备份恢复 | `finance-core` |
| `identity` | 账号系统 | 注册、登录、退出、密码重设、登录状态 | 无 |
| `cloud-sync` | 云端同步与冲突保护 | 同账号跨设备同步、登录冲突识别、备份和人工选择 | `finance-core`、`local-storage`、`identity` |
| `desktop-web` | 电脑网页 | 在电脑浏览器查看和修改同一份云端数据 | `asset-summary`、`cloud-sync` |
| `android-delivery` | 安卓交付与更新 | 本地打包 APK、检查新版本、下载并交给安卓安装 | `asset-summary`、`cloud-sync` |

## 推荐实施顺序

1. `finance-core` 与 `identity` 可并行。
2. `asset-summary` 与 `local-storage` 在 `finance-core` 后可并行。
3. `cloud-sync` 在 `finance-core`、`local-storage`、`identity` 完成后实施。
4. `desktop-web` 与 `android-delivery` 在 `asset-summary`、`cloud-sync` 完成后可并行。

## 明确不做

- 本轮不新增预算、复杂报表和投资分析。
- 本轮不开发 iOS App。
- 本轮不接入付费后台或付费汇率服务。
- 本轮不把财务数据、账号密码或签名密钥发布到 GitHub。
