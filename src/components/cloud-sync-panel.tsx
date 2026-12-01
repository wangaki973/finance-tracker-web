import { AuthPanel } from "@/features/auth/AuthPanel";
import { SyncPanel } from "@/features/sync/SyncPanel";
import { logout, type User } from "@/lib/firebase";
import type { SyncStatus } from "@/services/sync/sync-events";

export type CloudSyncStatus = "local" | "loading" | "syncing" | "synced" | "waiting" | "error";

type CloudSyncPanelProps = {
  user: User | null;
  status: CloudSyncStatus;
  message: string;
  localUpdatedAt?: string | null;
  cloudUpdatedAt?: string | null;
  onUpload?: () => void;
  onDownload?: () => void;
};

const LEGACY_STATUS_MAP: Record<CloudSyncStatus, SyncStatus> = {
  local: "local-only",
  loading: "cloud-checking",
  syncing: "uploading",
  synced: "clean",
  waiting: "cloud-checking",
  error: "error",
};

export function CloudSyncPanel({
  user,
  status,
  message,
  localUpdatedAt = null,
  cloudUpdatedAt = null,
  onUpload,
  onDownload,
}: CloudSyncPanelProps) {
  if (user) {
    return (
      <SyncPanel
        email={message || user.email || "已登录"}
        status={LEGACY_STATUS_MAP[status]}
        localUpdatedAt={localUpdatedAt}
        cloudUpdatedAt={cloudUpdatedAt}
        onUpload={onUpload}
        onDownload={onDownload}
        onLogout={() => void logout()}
      />
    );
  }

  return <AuthPanel />;
}
