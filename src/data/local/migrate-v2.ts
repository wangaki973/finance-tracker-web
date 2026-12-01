import { DEFAULT_FX_RATES, DEFAULT_LABELS } from "@/domain/finance/defaults";
import { isFinanceStateV3 } from "@/domain/finance/schema";
import type { FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { IndexedDbFinanceRepository } from "@/data/local/finance-repository";

export const LEGACY_WALLET_KEY = "finance-tracker::wallet-v2";

type MigrationResult =
  | { status: "migrated"; state: FinanceStateV3; raw: string }
  | { status: "invalid"; raw: string; reason: "invalid-json" | "invalid-legacy-state" };

type StorageMigrationResult =
  | MigrationResult
  | { status: "already-migrated"; state: FinanceStateV3 }
  | { status: "no-legacy" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function migrateCandidate(value: unknown, deviceId: string): FinanceStateV3 | null {
  if (!isRecord(value) || !Array.isArray(value.accounts) || !Array.isArray(value.transactions)) {
    return null;
  }
  if (typeof value.updatedAt !== "string" || !Number.isFinite(Date.parse(value.updatedAt))) {
    return null;
  }

  const accounts = value.accounts.map((account) => {
    if (!isRecord(account)) return account;
    return {
      ...account,
      updatedAt: value.updatedAt,
      deletedAt: null,
    };
  });

  const state = {
    schemaVersion: 3,
    revision: 0,
    updatedAt: value.updatedAt,
    updatedBy: deviceId,
    accounts,
    transactions: value.transactions,
    labels: value.labels ?? DEFAULT_LABELS,
    fxRates: value.fxRates ?? DEFAULT_FX_RATES,
  };

  return isFinanceStateV3(state) ? state : null;
}

export function migrateLegacyWallet(raw: string, deviceId: string): MigrationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { status: "invalid", raw, reason: "invalid-json" };
  }

  const state = migrateCandidate(parsed, deviceId);
  return state
    ? { status: "migrated", state, raw }
    : { status: "invalid", raw, reason: "invalid-legacy-state" };
}

export async function migrateLegacyWalletFromStorage(
  storage: Pick<Storage, "getItem">,
  repository: IndexedDbFinanceRepository,
  deviceId: string,
): Promise<StorageMigrationResult> {
  const existing = await repository.loadWallet();
  if (existing) return { status: "already-migrated", state: existing };

  const raw = storage.getItem(LEGACY_WALLET_KEY);
  if (raw === null) return { status: "no-legacy" };

  const result = migrateLegacyWallet(raw, deviceId);
  if (result.status === "invalid") return result;

  const meta: SyncMeta = {
    deviceId,
    baseRevision: null,
    localDirty: true,
    lastSyncedAt: null,
  };
  await repository.saveMigratedWallet(result.state, meta);
  return result;
}
