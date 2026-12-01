import { openFinanceDatabase, SNAPSHOT_STORE } from "@/data/local/database";
import { isFinanceStateV3 } from "@/domain/finance/schema";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";

export type SnapshotReason =
  | "before-migration"
  | "before-upload"
  | "before-download"
  | "before-merge"
  | "before-restore";

export type WalletSnapshot = {
  id: string;
  createdAt: string;
  reason: SnapshotReason;
  state: FinanceStateV3;
};

type SnapshotContext = {
  id: string;
  createdAt: string;
};

type RestoreContext = {
  restoredAt: string;
  deviceId: string;
  baseRevision: number | null;
};

export type FinanceRestoreRepository = {
  saveMigratedWallet(state: FinanceStateV3, meta: SyncMeta): Promise<void>;
};

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("snapshot-transaction-failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("snapshot-transaction-aborted"));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("snapshot-request-failed"));
  });
}

function isWalletSnapshot(value: unknown): value is WalletSnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<WalletSnapshot>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.createdAt === "string" &&
    Number.isFinite(Date.parse(candidate.createdAt)) &&
    typeof candidate.reason === "string" &&
    isFinanceStateV3(candidate.state)
  );
}

export class IndexedDbSnapshotRepository {
  async create(
    state: FinanceStateV3,
    reason: SnapshotReason,
    context: SnapshotContext,
  ): Promise<WalletSnapshot> {
    if (!isFinanceStateV3(state)) throw new Error("invalid-finance-state");
    if (!context.id.trim() || !Number.isFinite(Date.parse(context.createdAt))) {
      throw new Error("invalid-snapshot-context");
    }

    const snapshot: WalletSnapshot = {
      id: context.id,
      createdAt: context.createdAt,
      reason,
      state,
    };
    const database = await openFinanceDatabase();
    try {
      const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
      const completed = transactionComplete(transaction);
      transaction.objectStore(SNAPSHOT_STORE).put(snapshot);
      await completed;
    } finally {
      database.close();
    }

    await this.prune(10);
    return snapshot;
  }

  async list(): Promise<WalletSnapshot[]> {
    const database = await openFinanceDatabase();
    try {
      const transaction = database.transaction(SNAPSHOT_STORE, "readonly");
      const completed = transactionComplete(transaction);
      const values = await requestResult(transaction.objectStore(SNAPSHOT_STORE).getAll());
      await completed;
      return values
        .filter(isWalletSnapshot)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    } finally {
      database.close();
    }
  }

  async restore(
    snapshotId: string,
    finances: FinanceRestoreRepository,
    context: RestoreContext,
  ): Promise<FinanceStateV3> {
    const snapshot = (await this.list()).find((item) => item.id === snapshotId);
    if (!snapshot) throw new Error("snapshot-not-found");

    const restored: FinanceStateV3 = {
      ...snapshot.state,
      updatedAt: context.restoredAt,
      updatedBy: context.deviceId,
    };
    const meta: SyncMeta = {
      deviceId: context.deviceId,
      baseRevision: context.baseRevision,
      localDirty: true,
      lastSyncedAt: null,
    };
    await finances.saveMigratedWallet(restored, meta);
    return restored;
  }

  private async prune(limit: number): Promise<void> {
    const snapshots = await this.list();
    const obsolete = snapshots.slice(limit);
    if (obsolete.length === 0) return;

    const database = await openFinanceDatabase();
    try {
      const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
      const completed = transactionComplete(transaction);
      obsolete.forEach((snapshot) => transaction.objectStore(SNAPSHOT_STORE).delete(snapshot.id));
      await completed;
    } finally {
      database.close();
    }
  }
}
