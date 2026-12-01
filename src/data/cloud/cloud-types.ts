import type { FinanceStateV3 } from "@/domain/finance/types";

export type CloudWalletReadResult =
  | { status: "missing" }
  | { status: "wallet"; state: FinanceStateV3; migratedFromLegacy: boolean };

export class RevisionConflictError extends Error {
  constructor(public readonly currentRevision: number | null) {
    super("cloud-revision-conflict");
    this.name = "RevisionConflictError";
  }
}
