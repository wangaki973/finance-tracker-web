import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { scanPublicBuild } from "./check-public-build.mjs";

const owner = "wangaki973";
const repo = "finance-tracker-web";
const distDir = new URL("../dist", import.meta.url).pathname;

const findings = scanPublicBuild(distDir);
if (findings.length > 0) {
  throw new Error(`公开产物扫描失败，发布已中止：\n- ${findings.join("\n- ")}`);
}

function api(path, method = "GET", body) {
  const args = ["api", path, "--method", method];
  const options = { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 };
  if (body) {
    args.push("--input", "-");
    options.input = JSON.stringify(body);
  }
  return JSON.parse(execFileSync("gh", args, options));
}

function listFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const absolutePath = join(directory, name);
    return statSync(absolutePath).isDirectory() ? listFiles(absolutePath) : [absolutePath];
  });
}

const currentRef = api(`repos/${owner}/${repo}/git/ref/heads/gh-pages`);
const tree = [];

for (const absolutePath of listFiles(distDir)) {
  const blob = api(`repos/${owner}/${repo}/git/blobs`, "POST", {
    content: readFileSync(absolutePath).toString("base64"),
    encoding: "base64",
  });
  tree.push({ path: relative(distDir, absolutePath), mode: "100644", type: "blob", sha: blob.sha });
}

const noJekyllBlob = api(`repos/${owner}/${repo}/git/blobs`, "POST", { content: "", encoding: "utf-8" });
tree.push({ path: ".nojekyll", mode: "100644", type: "blob", sha: noJekyllBlob.sha });

const nextTree = api(`repos/${owner}/${repo}/git/trees`, "POST", { tree });
const commit = api(`repos/${owner}/${repo}/git/commits`, "POST", {
  message: "发布钱包更新",
  tree: nextTree.sha,
  parents: [currentRef.object.sha],
});

api(`repos/${owner}/${repo}/git/refs/heads/gh-pages`, "PATCH", {
  sha: commit.sha,
  force: false,
});

process.stdout.write(`发布成功：${commit.sha}\n`);
