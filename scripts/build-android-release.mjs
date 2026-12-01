import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const gradleFile = join(root, "android/app/build.gradle");
const gradleSource = readFileSync(gradleFile, "utf8");
const versionName = gradleSource.match(/versionName\s+["']([^"']+)["']/)?.[1];
const versionCode = Number(gradleSource.match(/versionCode\s+(\d+)/)?.[1]);

if (!versionName || !Number.isInteger(versionCode)) throw new Error("无法从 Android 配置读取版本号。");

const signingProperties =
  process.env.FINANCE_TRACKER_SIGNING_PROPERTIES ?? join(homedir(), "Documents/我的钱包-签名密钥/key.properties");
if (!existsSync(signingProperties)) throw new Error("未找到仓库外的 APK 签名配置。");

const run = (command, args, cwd = root, env = process.env) =>
  execFileSync(command, args, { cwd, env, stdio: "inherit" });

run("npm", ["run", "build"]);
run(join(root, "node_modules/.bin/cap"), ["sync", "android"]);
run("./gradlew", ["assembleRelease"], join(root, "android"), {
  ...process.env,
  FINANCE_TRACKER_SIGNING_PROPERTIES: signingProperties,
});

const sourceApk = join(root, "android/app/build/outputs/apk/release/app-release.apk");
const apkName = `my-wallet-${versionName}.apk`;
const outputApk = join(root, "release", apkName);
const outputManifest = join(root, "release/latest.json");
copyFileSync(sourceApk, outputApk);

const apkUrl = `https://github.com/wangaki973/finance-tracker-web/releases/download/v${versionName}/${apkName}`;
run(process.execPath, [
  "scripts/create-release-manifest.mjs",
  "--apk", outputApk,
  "--output", outputManifest,
  "--version-name", versionName,
  "--version-code", String(versionCode),
  "--minimum-version-code", String(versionCode),
  "--apk-url", apkUrl,
  "--note", "修复相同数据被误判为冲突",
  "--note", "忽略字段顺序和纯同步版本差异",
  "--note", "当前账户与删除记录差异分开显示",
]);

const buildToolsRoot = join(homedir(), "Library/Android/sdk/build-tools");
const buildToolsVersion = readdirSync(buildToolsRoot).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
const apksigner = buildToolsVersion ? join(buildToolsRoot, buildToolsVersion, "apksigner") : "";
if (!apksigner || !existsSync(apksigner)) throw new Error("未找到 Android apksigner。");
run(apksigner, ["verify", "--print-certs", outputApk]);

process.stdout.write(`本地发布产物已生成：\n- ${resolve(outputApk)}\n- ${resolve(outputManifest)}\n`);
