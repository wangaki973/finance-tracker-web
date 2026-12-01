import { isFinanceStateV3 } from "@/domain/finance/schema";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import {
  readStoreValue,
  SYNC_META_STORE,
  WALLET_STORE,
  writeStoreValue,
  writeStoreValues,
} from "@/data/local/database";

const CURRENT_KEY = "current";

function isSyncMeta(value: unknown): value is SyncMeta {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SyncMeta>;
  return (
    typeof candidate.deviceId === "string" &&
    candidate.deviceId.trim().length > 0 &&
    (candidate.baseRevision === null ||
      (Number.isInteger(candidate.baseRevision) && Number(candidate.baseRevision) >= 0)) &&
    typeof candidate.localDirty === "boolean" &&
    (candidate.lastSyncedAt === null || typeof candidate.lastSyncedAt === "string")
  );
}

export class IndexedDbFinanceRepository {
  async loadWallet(): Promise<FinanceStateV3 | null> {
    const value = await readStoreValue<unknown>(WALLET_STORE, CURRENT_KEY);
    if (value === null) return null;
    if (!isFinanceStateV3(value)) throw new Error("invalid-finance-state-stored");
    return value;
  }

  async saveWallet(state: FinanceStateV3): Promise<void> {
    if (!isFinanceStateV3(state)) throw new Error("invalid-finance-state");
    await writeStoreValue(WALLET_STORE, CURRENT_KEY, state);
  }

  async loadSyncMeta(): Promise<SyncMeta | null> {
    const value = await readStoreValue<unknown>(SYNC_META_STORE, CURRENT_KEY);
    if (value === null) return null;
    if (!isSyncMeta(value)) throw new Error("invalid-sync-meta-stored");
    return value;
  }

  async saveSyncMeta(meta: SyncMeta): Promise<void> {
    if (!isSyncMeta(meta)) throw new Error("invalid-sync-meta");
    await writeStoreValue(SYNC_META_STORE, CURRENT_KEY, meta);
  }

  async saveMigratedWallet(state: FinanceStateV3, meta: SyncMeta): Promise<void> {
    if (!isFinanceStateV3(state)) throw new Error("invalid-finance-state");
    if (!isSyncMeta(meta)) throw new Error("invalid-sync-meta");
    await writeStoreValues([
      { storeName: WALLET_STORE, key: CURRENT_KEY, value: state },
      { storeName: SYNC_META_STORE, key: CURRENT_KEY, value: meta },
    ]);
  }
}
