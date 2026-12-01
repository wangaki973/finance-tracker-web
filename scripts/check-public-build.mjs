import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_DIST = fileURLToPath(new URL("../dist", import.meta.url));
const TEXT_EXTENSIONS = new Set([".css", ".html", ".js", ".json", ".map", ".svg", ".txt", ".webmanifest"]);
const FORBIDDEN_FILE_NAMES = [/^\.env/i, /\.jks$/i, /\.keystore$/i, /(?:backup|wallet).+\.json$/i];
const SENSITIVE_PATTERNS = [
  { label: "私钥", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { label: "Google OAuth 授权码", pattern: /4\/0A[A-Za-z0-9_-]{20,}/ },
  { label: "Google 刷新令牌", pattern: /1\/\/[A-Za-z0-9_-]{20,}/ },
  { label: "明文密码或令牌", pattern: /["'](?:password|refresh[_-]?token|access[_-]?token|client[_-]?secret)["']\s*:\s*["'][^"']{6,}["']/i },
  { label: "用户本机绝对路径", pattern: /\/Users\/[A-Za-z0-9._-]+\// },
  { label: "端到端测试账号", pattern: /@example\.test/i },
];

function listFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const absolutePath = join(directory, name);
    return statSync(absolutePath).isDirectory() ? listFiles(absolutePath) : [absolutePath];
  });
}

export function scanText(text) {
  return SENSITIVE_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ label }) => label);
}

export function scanPublicBuild(directory = DEFAULT_DIST) {
  const root = resolve(directory);
  const findings = [];
  for (const file of listFiles(root)) {
    const fileName = basename(file);
    const path = relative(root, file);
    if (FORBIDDEN_FILE_NAMES.some((pattern) => pattern.test(fileName))) {
      findings.push(`${path}：禁止公开的文件名`);
    }
    if (!TEXT_EXTENSIONS.has(extname(file).toLowerCase()) && fileName !== "manifest.webmanifest") continue;
    for (const label of scanText(readFileSync(file, "utf8"))) {
      findings.push(`${path}：检测到${label}`);
    }
  }
  return findings;
}

function main() {
  if (process.argv.includes("--self-test")) {
    const findings = scanText("authorization_code=4/0ATsMZqExampleSensitiveCode123456789");
    if (!findings.includes("Google OAuth 授权码")) throw new Error("敏感信息扫描自检失败");
    process.stdout.write("公开产物扫描自检通过：测试授权码已被阻止。\n");
    return;
  }

  const findings = scanPublicBuild(process.argv[2] ?? DEFAULT_DIST);
  if (findings.length > 0) {
    process.stderr.write(`公开产物扫描失败：\n- ${findings.join("\n- ")}\n`);
    process.exitCode = 1;
    return;
  }
  process.stdout.write("公开产物扫描通过：未发现禁止公开的秘密、备份或本机路径。\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
