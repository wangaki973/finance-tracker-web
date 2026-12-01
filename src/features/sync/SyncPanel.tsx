import { Cloud, DownloadCloud, LogOut, RefreshCw, UploadCloud } from "lucide-react";

import type { SyncStatus } from "@/services/sync/sync-events";

type SyncPanelProps = {
  email: string;
  status: SyncStatus;
  localUpdatedAt: string | null;
  cloudUpdatedAt: string | null;
  onUpload?: () => void;
  onDownload?: () => void;
  onLogout: () => void;
};

const STATUS_LABELS: Record<SyncStatus, string> = {
  "local-only": "仅保存在本机",
  "auth-loading": "正在确认账号",
  "cloud-checking": "正在检查两侧数据",
  clean: "本机与云端一致",
  "local-dirty": "本机有未上传修改",
  "cloud-newer": "云端有新版本",
  conflict: "本机与云端需要处理冲突",
  uploading: "正在上传本机数据",
  downloading: "正在下载云端数据",
  "offline-pending": "离线，等待重新操作",
  error: "同步失败",
};

function formatTime(value: string | null) {
  return value ? new Date(value).toLocaleString("zh-CN") : "暂无";
}

export function SyncPanel({
  email,
  status,
  localUpdatedAt,
  cloudUpdatedAt,
  onUpload,
  onDownload,
  onLogout,
}: SyncPanelProps) {
  const busy = status === "uploading" || status === "downloading" || status === "cloud-checking";
  const StatusIcon = busy ? RefreshCw : Cloud;

  return (
    <section className="cloud-panel sync-panel">
      <div className="cloud-login-heading">
        <StatusIcon className={busy ? "spin" : ""} />
        <div className="cloud-panel-copy">
          <strong>{STATUS_LABELS[status]}</strong>
          <span>{email}</span>
        </div>
        <button type="button" className="cloud-icon-button" aria-label="退出云同步账号" onClick={onLogout}>
          <LogOut />
        </button>
      </div>

      <div className="sync-times">
        <span>本机更新：{formatTime(localUpdatedAt)}</span>
        <span>云端更新：{formatTime(cloudUpdatedAt)}</span>
      </div>

      <div className="sync-actions">
        <button
          type="button"
          aria-label="上传本机数据到云端"
          data-recommended={status === "local-dirty"}
          disabled={busy || !onUpload}
          onClick={onUpload}
        >
          <UploadCloud />
          上传本机数据到云端
        </button>
        <button
          type="button"
          aria-label="从云端下载到本机"
          data-recommended={status === "cloud-newer"}
          disabled={busy || !onDownload}
          onClick={onDownload}
        >
          <DownloadCloud />
          从云端下载到本机
        </button>
      </div>
    </section>
  );
}
