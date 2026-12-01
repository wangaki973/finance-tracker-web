import type { CloudWalletReadResult } from "@/data/cloud/cloud-types";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";

export type SyncStatus =
  | "local-only"
  | "auth-loading"
  | "cloud-checking"
  | "clean"
  | "local-dirty"
  | "cloud-newer"
  | "conflict"
  | "uploading"
  | "downloading"
  | "offline-pending"
  | "error";

export type SyncSession = {
  status: SyncStatus;
  local: FinanceStateV3 | null;
  cloud: FinanceStateV3 | null;
  meta: SyncMeta | null;
  error: string | null;
};

export type InitialSyncInput = {
  local: FinanceStateV3 | null;
  cloud: CloudWalletReadResult;
  meta: SyncMeta | null;
};

export type RemoteWalletEvent = {
  type: "remote-wallet";
  state: FinanceStateV3;
};

export type SyncFailureEvent = {
  type: "failure";
  message: string;
  offline: boolean;
};

export type SyncEvent = RemoteWalletEvent | SyncFailureEvent;
