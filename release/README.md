# Android 发布说明

## 签名身份

- 密钥别名：`my-wallet-release`
- 证书 SHA-256：`9D:D6:68:51:69:FF:7B:79:E9:D3:17:DD:44:61:27:99:6B:6F:E1:64:82:AE:BC:5C:54:99:EE:EF:D6:89:AF:0F`
- 私密文件位置：仓库外的 `~/Documents/我的钱包-签名密钥/`

仓库只记录公开证书指纹，不保存密钥、密码或私密属性。构建时通过环境变量 `FINANCE_TRACKER_SIGNING_PROPERTIES` 指向仓库外的 `key.properties`。

## 备份责任

必须把整个“我的钱包-签名密钥”文件夹复制到至少一个断网保存的 U 盘或移动硬盘。密钥或密码丢失后，已安装的 App 将无法通过覆盖安装升级。

## 本地签名验证

```bash
cd android
FINANCE_TRACKER_SIGNING_PROPERTIES="$HOME/Documents/我的钱包-签名密钥/key.properties" ./gradlew assembleRelease
"$HOME/Library/Android/sdk/build-tools/36.1.0/apksigner" verify --print-certs app/build/outputs/apk/release/app-release.apk
```

APK 和版本清单默认只在本地生成，不自动上传或发布。

## 生成本地发布产物

```bash
npm run build:android-release
```

该命令生成 `release/my-wallet-<版本>.apk` 和 `release/latest.json`，同时校验 APK 签名。两个文件都保持在本机，只有在用户单独批准发布后才允许上传。
