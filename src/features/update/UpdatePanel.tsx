import { Download, RefreshCw, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { RuntimePlatform } from "@/app/platform";
import { AndroidUpdateGateway, type DownloadProgress, type DownloadedPackage } from "@/services/update/android-update-gateway";
import { HttpReleaseManifestClient, UpdateService } from "@/services/update/update-service";
import type {
  AppRelease,
  CurrentAppVersion,
  ReleaseManifestClient,
  UpdateCheckResult,
} from "@/services/update/update-types";

type UpdateGateway = {
  getCurrentVersion(): Promise<CurrentAppVersion>;
  download(release: AppRelease): Promise<DownloadedPackage>;
  observeDownload(listener: (progress: DownloadProgress) => void): Promise<{ remove(): Promise<void> }>;
  requestInstall(): Promise<{ status: "permission-required" | "opened" }>;
};

type UpdatePanelProps = {
  platform: RuntimePlatform;
  gateway?: UpdateGateway;
  manifests?: ReleaseManifestClient;
  confirmAction?: (message: string) => boolean;
};

const MANIFEST_URL =
  import.meta.env.VITE_UPDATE_MANIFEST_URL ??
  "https://wangaki973.github.io/finance-tracker-web/latest.json";

const defaultGateway = new AndroidUpdateGateway();
const defaultManifests = new HttpReleaseManifestClient(MANIFEST_URL);

export function UpdatePanel({
  platform,
  gateway = defaultGateway,
  manifests = defaultManifests,
  confirmAction = (message) => window.confirm(message),
}: UpdatePanelProps) {
  const [current, setCurrent] = useState<CurrentAppVersion | null>(null);
  const [check, setCheck] = useState<UpdateCheckResult | null>(null);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [downloaded, setDownloaded] = useState<DownloadedPackage | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const listenerRef = useRef<{ remove(): Promise<void> } | null>(null);

  useEffect(() => {
    if (platform !== "android") return;
    let disposed = false;
    void gateway
      .getCurrentVersion()
      .then((version) => !disposed && setCurrent(version))
      .catch(() => !disposed && setMessage("无法读取当前 App 版本。"));
    return () => {
      disposed = true;
      void listenerRef.current?.remove();
    };
  }, [gateway, platform]);

  if (platform !== "android") return null;

  async function handleCheck() {
    if (!current) return;
    setBusy(true);
    setMessage("");
    setDownloaded(null);
    const result = await new UpdateService(manifests).check(current);
    setCheck(result);
    if (result.status === "up-to-date") setMessage("已是最新版。");
    if (result.status === "error" || result.status === "unsupported") setMessage(result.message);
    setBusy(false);
  }

  async function handleDownload(release: AppRelease) {
    if (!confirmAction(`确定下载 ${release.versionName} 版本吗？下载后仍需在安卓系统确认安装。`)) return;
    setBusy(true);
    setMessage("正在下载并校验安装包…");
    setProgress({ downloadedBytes: 0, totalBytes: 0 });
    try {
      listenerRef.current = await gateway.observeDownload(setProgress);
      const result = await gateway.download(release);
      setDownloaded(result);
      setMessage("下载完成且 SHA-256 校验通过，可以打开系统安装页。" );
    } catch {
      setDownloaded(null);
      setMessage("下载或校验失败，当前 App 和财务数据没有改变。" );
    } finally {
      setBusy(false);
      await listenerRef.current?.remove();
      listenerRef.current = null;
    }
  }

  async function handleInstall() {
    if (!downloaded || !confirmAction("确定打开安卓系统安装确认页吗？最终安装仍由你在系统界面确认。")) return;
    try {
      const result = await gateway.requestInstall();
      setMessage(
        result.status === "permission-required"
          ? "请在系统设置中允许此 App 安装未知应用，返回后再次点击安装。"
          : "已打开安卓系统安装确认页。",
      );
    } catch {
      setMessage("无法打开安装页，当前 App 和财务数据没有改变。" );
    }
  }

  const available = check?.status === "available" ? check.release : null;
  const required = check?.status === "available" && check.required;
  const percent = progress && progress.totalBytes > 0
    ? Math.min(100, Math.round((progress.downloadedBytes / progress.totalBytes) * 100))
    : null;

  return (
    <section className="cloud-panel update-panel">
      <div className="cloud-login-heading">
        <Smartphone />
        <div className="cloud-panel-copy">
          <strong>App 更新</strong>
          <span>当前版本：{current ? `${current.versionName}（${current.versionCode}）` : "读取中…"}</span>
        </div>
      </div>

      <button type="button" className="settings-button" disabled={!current || busy} onClick={() => void handleCheck()}>
        <RefreshCw className={busy ? "spin" : ""} />
        检查更新
      </button>

      {available ? (
        <div className="mt-3 space-y-3 rounded-xl border border-border p-3">
          <strong>发现 {available.versionName} 版本</strong>
          {required ? <p>当前版本低于最低支持版本，建议尽快更新。</p> : null}
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {available.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
          {!downloaded ? (
            <button type="button" className="settings-button" disabled={busy} onClick={() => void handleDownload(available)}>
              <Download />
              下载并校验 APK
            </button>
          ) : (
            <button type="button" className="settings-button" onClick={() => void handleInstall()}>
              <Smartphone />
              打开系统安装页
            </button>
          )}
        </div>
      ) : null}
      {progress ? <p>下载进度：{percent === null ? "计算中" : `${percent}%`}</p> : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </section>
  );
}
