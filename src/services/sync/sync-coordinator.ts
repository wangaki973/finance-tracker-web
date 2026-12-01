import type { CloudWalletReadResult } from "@/data/cloud/cloud-types";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { createInitialSyncSession, hasMeaningfulLocalData } from "@/services/sync/sync-machine";
import type { SyncSession } from "@/services/sync/sync-events";
import { isOfflineError } from "@/services/sync/network-errors";

export type SyncLocalRepository = {
  loadWallet(): Promise<FinanceStateV3 | null>;
  loadSyncMeta(): Promise<SyncMeta | null>;
  saveMigratedWallet(state: FinanceStateV3, meta: SyncMeta): Promise<void>;
};

export type SyncCloudGateway = {
  read(userId: string): Promise<CloudWalletReadResult>;
};

export class SyncCoordinator {
  constructor(
    private readonly localRepository: SyncLocalRepository,
    private readonly cloudGateway: SyncCloudGateway,
  ) {}

  async initialize(userId: string): Promise<SyncSession> {
    const [local, meta] = await Promise.all([
      this.localRepository.loadWallet(),
      this.localRepository.loadSyncMeta(),
    ]);
    let cloud: CloudWalletReadResult;
    try {
      cloud = await this.cloudGateway.read(userId);
    } catch (error) {
      if (!isOfflineError(error)) throw error;
      return {
        status: "offline-pending",
        local,
        cloud: null,
        meta,
        error: "当前网络不可用，云端同步已暂停。",
      };
    }
    const session = createInitialSyncSession({ local, meta, cloud });

    if (session.status === "clean" && local && cloud.status === "wallet") {
      const alignedLocal: FinanceStateV3 = {
        ...local,
        revision: cloud.state.revision,
        updatedAt: cloud.state.updatedAt,
        updatedBy: cloud.state.updatedBy,
      };
      const nextMeta: SyncMeta = {
        deviceId: meta?.deviceId ?? local.updatedBy,
        baseRevision: cloud.state.revision,
        localDirty: false,
        lastSyncedAt: cloud.state.updatedAt,
      };
      const needsAlignment =
        local.revision !== alignedLocal.revision ||
        local.updatedAt !== alignedLocal.updatedAt ||
        local.updatedBy !== alignedLocal.updatedBy ||
        meta?.baseRevision !== nextMeta.baseRevision ||
        meta?.localDirty !== false ||
        meta?.lastSyncedAt !== nextMeta.lastSyncedAt;

      if (needsAlignment) {
        await this.localRepository.saveMigratedWallet(alignedLocal, nextMeta);
      }
      return { ...session, local: alignedLocal, meta: nextMeta };
    }

    if (
      session.status === "cloud-newer" &&
      cloud.status === "wallet" &&
      !hasMeaningfulLocalData(session)
    ) {
      const nextMeta: SyncMeta = {
        deviceId: meta?.deviceId ?? cloud.state.updatedBy,
        baseRevision: cloud.state.revision,
        localDirty: false,
        lastSyncedAt: cloud.state.updatedAt,
      };
      await this.localRepository.saveMigratedWallet(cloud.state, nextMeta);
      return { ...session, local: cloud.state, meta: nextMeta, status: "clean" };
    }

    return session;
  }
}
