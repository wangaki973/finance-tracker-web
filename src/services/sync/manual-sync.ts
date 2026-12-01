import { RevisionConflictError, type CloudWalletReadResult } from "@/data/cloud/cloud-types";
import type { SnapshotReason, WalletSnapshot } from "@/data/local/snapshot-repository";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { isOfflineError } from "@/services/sync/network-errors";

export type ManualSyncResult =
  | { status: "success"; state: FinanceStateV3; meta: SyncMeta }
  | { status: "conflict"; local: FinanceStateV3; cloud: FinanceStateV3 }
  | { status: "missing-local" }
  | { status: "missing-cloud" }
  | { status: "offline"; error: unknown };

export type ManualSyncLocalRepository = {
  loadWallet(): Promise<FinanceStateV3 | null>;
  loadSyncMeta(): Promise<SyncMeta | null>;
  saveMigratedWallet(state: FinanceStateV3, meta: SyncMeta): Promise<void>;
};

export type ManualSyncCloudGateway = {
  read(userId: string): Promise<CloudWalletReadResult>;
  write(
    userId: string,
    expectedRevision: number | null,
    state: FinanceStateV3,
  ): Promise<FinanceStateV3>;
};

export type ManualSyncSnapshotRepository = {
  create(
    state: FinanceStateV3,
    reason: SnapshotReason,
    context: { id: string; createdAt: string },
  ): Promise<WalletSnapshot>;
};

export type ManualSyncContext = {
  now(): string;
  createId(): string;
};

export class ManualSyncService {
  constructor(
    private readonly local: ManualSyncLocalRepository,
    private readonly cloud: ManualSyncCloudGateway,
    private readonly snapshots: ManualSyncSnapshotRepository,
    private readonly context: ManualSyncContext,
  ) {}

  async uploadLocal(userId: string): Promise<ManualSyncResult> {
    const [localState, meta] = await Promise.all([
      this.local.loadWallet(),
      this.local.loadSyncMeta(),
    ]);
    if (!localState) return { status: "missing-local" };

    let cloudResult: CloudWalletReadResult;
    try {
      cloudResult = await this.cloud.read(userId);
    } catch (error) {
      if (isOfflineError(error)) return { status: "offline", error };
      throw error;
    }

    const expectedRevision = meta?.baseRevision ?? null;
    if (
      cloudResult.status === "wallet" &&
      cloudResult.state.revision !== expectedRevision
    ) {
      return { status: "conflict", local: localState, cloud: cloudResult.state };
    }
    if (cloudResult.status === "missing" && expectedRevision !== null) {
      return { status: "missing-cloud" };
    }

    await this.createSnapshot(localState, "before-upload");
    if (cloudResult.status === "wallet") {
      await this.createSnapshot(cloudResult.state, "before-upload");
    }

    let written: FinanceStateV3;
    try {
      written = await this.cloud.write(userId, expectedRevision, localState);
    } catch (error) {
      if (error instanceof RevisionConflictError) {
        const latest = await this.cloud.read(userId);
        if (latest.status === "wallet") {
          return { status: "conflict", local: localState, cloud: latest.state };
        }
      }
      if (isOfflineError(error)) return { status: "offline", error };
      throw error;
    }

    const nextMeta: SyncMeta = {
      deviceId: meta?.deviceId ?? localState.updatedBy,
      baseRevision: written.revision,
      localDirty: false,
      lastSyncedAt: this.context.now(),
    };
    await this.local.saveMigratedWallet(written, nextMeta);
    return { status: "success", state: written, meta: nextMeta };
  }

  async downloadCloud(userId: string): Promise<ManualSyncResult> {
    const [localState, meta] = await Promise.all([
      this.local.loadWallet(),
      this.local.loadSyncMeta(),
    ]);

    let cloudResult: CloudWalletReadResult;
    try {
      cloudResult = await this.cloud.read(userId);
    } catch (error) {
      if (isOfflineError(error)) return { status: "offline", error };
      throw error;
    }
    if (cloudResult.status === "missing") return { status: "missing-cloud" };
    if (localState && meta?.localDirty) {
      return { status: "conflict", local: localState, cloud: cloudResult.state };
    }

    if (localState) await this.createSnapshot(localState, "before-download");
    const nextMeta: SyncMeta = {
      deviceId: meta?.deviceId ?? cloudResult.state.updatedBy,
      baseRevision: cloudResult.state.revision,
      localDirty: false,
      lastSyncedAt: this.context.now(),
    };
    await this.local.saveMigratedWallet(cloudResult.state, nextMeta);
    return { status: "success", state: cloudResult.state, meta: nextMeta };
  }

  private createSnapshot(state: FinanceStateV3, reason: SnapshotReason) {
    return this.snapshots.create(state, reason, {
      id: this.context.createId(),
      createdAt: this.context.now(),
    });
  }
}
