import { doc, getDoc, onSnapshot, runTransaction, type Firestore } from "firebase/firestore";

import { RevisionConflictError, type CloudWalletReadResult } from "@/data/cloud/cloud-types";
import { migrateLegacyWallet } from "@/data/local/migrate-v2";
import { isFinanceStateV3 } from "@/domain/finance/schema";
import type { FinanceStateV3 } from "@/domain/finance/types";

export type CloudDocumentAdapter = {
  readDocument(userId: string): Promise<unknown | null>;
  writeIfRevision(
    userId: string,
    expectedRevision: number | null,
    state: FinanceStateV3,
  ): Promise<FinanceStateV3>;
  observeDocument(
    userId: string,
    onDocument: (document: unknown | null) => void,
    onError: (error: Error) => void,
  ): () => void;
};

export function createFirebaseCloudDocumentAdapter(database: Firestore): CloudDocumentAdapter {
  const walletDocument = (userId: string) => doc(database, "wallets", userId);

  return {
    readDocument: async (userId) => {
      const snapshot = await getDoc(walletDocument(userId));
      return snapshot.exists() ? snapshot.data() : null;
    },
    writeIfRevision: (userId, expectedRevision, state) =>
      runTransaction(database, async (transaction) => {
        const reference = walletDocument(userId);
        const snapshot = await transaction.get(reference);
        const current = snapshot.exists() ? snapshot.data() : null;
        const currentRevision = current === null ? null : isFinanceStateV3(current) ? current.revision : 0;
        if (currentRevision !== expectedRevision) {
          throw new RevisionConflictError(currentRevision);
        }

        const nextState: FinanceStateV3 = {
          ...state,
          revision: (currentRevision ?? 0) + 1,
        };
        transaction.set(reference, nextState);
        return nextState;
      }),
    observeDocument: (userId, onDocument, onError) =>
      onSnapshot(
        walletDocument(userId),
        (snapshot) => onDocument(snapshot.exists() ? snapshot.data() : null),
        (error) => onError(error),
      ),
  };
}

export class FirestoreWalletGateway {
  constructor(
    private readonly adapter: CloudDocumentAdapter,
    private readonly deviceId: string,
  ) {}

  async read(userId: string): Promise<CloudWalletReadResult> {
    return this.mapDocument(await this.adapter.readDocument(userId));
  }

  async write(
    userId: string,
    expectedRevision: number | null,
    state: FinanceStateV3,
  ): Promise<FinanceStateV3> {
    if (!isFinanceStateV3(state)) throw new Error("invalid-finance-state");
    return this.adapter.writeIfRevision(userId, expectedRevision, state);
  }

  observe(
    userId: string,
    onWallet: (result: CloudWalletReadResult) => void,
    onError: (error: Error) => void,
  ) {
    return this.adapter.observeDocument(
      userId,
      (document) => {
        try {
          onWallet(this.mapDocument(document));
        } catch (error) {
          onError(error instanceof Error ? error : new Error("invalid-cloud-wallet"));
        }
      },
      onError,
    );
  }

  private mapDocument(document: unknown | null): CloudWalletReadResult {
    if (document === null) return { status: "missing" };
    if (isFinanceStateV3(document)) {
      return { status: "wallet", state: document, migratedFromLegacy: false };
    }

    let raw: string;
    try {
      raw = JSON.stringify(document);
    } catch {
      throw new Error("invalid-cloud-wallet");
    }
    const migration = migrateLegacyWallet(raw, this.deviceId);
    if (migration.status !== "migrated") throw new Error("invalid-cloud-wallet");
    return { status: "wallet", state: migration.state, migratedFromLegacy: true };
  }
}
