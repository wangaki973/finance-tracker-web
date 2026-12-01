import { walletContentsAreEquivalent } from "@/domain/merge/diff";
import type {
  InitialSyncInput,
  SyncEvent,
  SyncSession,
} from "@/services/sync/sync-events";

export function walletsAreEquivalent(
  left: NonNullable<SyncSession["local"]>,
  right: NonNullable<SyncSession["local"]>,
) {
  return walletContentsAreEquivalent(left, right);
}

export function hasMeaningfulLocalData(session: Pick<SyncSession, "local" | "meta">) {
  return Boolean(
    session.meta?.localDirty ||
      session.local?.accounts.length ||
      session.local?.transactions.length,
  );
}

export function createInitialSyncSession(input: InitialSyncInput): SyncSession {
  const session: SyncSession = {
    status: "cloud-checking",
    local: input.local,
    cloud: input.cloud.status === "wallet" ? input.cloud.state : null,
    meta: input.meta,
    error: null,
  };

  if (input.cloud.status === "missing") {
    return {
      ...session,
      status: hasMeaningfulLocalData(session) ? "local-dirty" : "local-only",
    };
  }
  if (input.local && walletsAreEquivalent(input.local, input.cloud.state)) {
    return { ...session, status: "clean" };
  }
  if (!hasMeaningfulLocalData(session)) return { ...session, status: "cloud-newer" };
  return { ...session, status: "conflict" };
}

export function reduceSyncSession(session: SyncSession, event: SyncEvent): SyncSession {
  if (event.type === "failure") {
    return {
      ...session,
      status: event.offline && hasMeaningfulLocalData(session) ? "offline-pending" : "error",
      error: event.message,
    };
  }

  if (session.local && walletsAreEquivalent(session.local, event.state)) {
    return { ...session, cloud: event.state, status: "clean", error: null };
  }
  return {
    ...session,
    cloud: event.state,
    status: session.meta?.localDirty ? "conflict" : "cloud-newer",
    error: null,
  };
}
