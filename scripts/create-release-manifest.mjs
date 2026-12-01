import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

function readArgument(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index < 0 || !process.argv[index + 1]) throw new Error(`缺少参数：--${name}`);
  return process.argv[index + 1];
}

const apkPath = resolve(readArgument("apk"));
const outputPath = resolve(readArgument("output"));
const versionName = readArgument("version-name");
const versionCode = Number(readArgument("version-code"));
const minimumVersionCode = Number(readArgument("minimum-version-code"));
const apkUrl = readArgument("apk-url");
const notes = process.argv.flatMap((value, index) =>
  value === "--note" && process.argv[index + 1] ? [process.argv[index + 1]] : [],
);

if (!Number.isInteger(versionCode) || versionCode <= 0) throw new Error("versionCode 必须是正整数。");
if (!Number.isInteger(minimumVersionCode) || minimumVersionCode <= 0 || minimumVersionCode > versionCode) {
  throw new Error("minimumVersionCode 必须是小于或等于 versionCode 的正整数。");
}
if (new URL(apkUrl).protocol !== "https:") throw new Error("APK 下载地址必须使用 HTTPS。");
if (notes.length === 0) throw new Error("至少需要一条更新说明。");

const sha256 = createHash("sha256").update(readFileSync(apkPath)).digest("hex");
const manifest = { versionName, versionCode, minimumVersionCode, apkUrl, sha256, notes };

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
process.stdout.write(`版本清单已生成：${outputPath}\nSHA-256：${sha256}\n`);
