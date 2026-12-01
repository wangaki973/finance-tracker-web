import {
  Download,
  Landmark,
  Settings2,
  Sun,
  TrendingUp,
  UserRound,
  WalletCards,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { InstallAppDialog } from "@/components/install-app-dialog";
import { getRuntimePlatform } from "@/app/platform";
import { IndexedDbFinanceRepository } from "@/data/local/finance-repository";
import { migrateLegacyWalletFromStorage } from "@/data/local/migrate-v2";
import { IndexedDbSnapshotRepository } from "@/data/local/snapshot-repository";
import {
  addAccount,
  changeAccountBalance,
  deleteAccount,
  renameAccount,
  updateFxRates,
  type FinanceCommandContext,
} from "@/domain/finance/commands";
import { createEmptyFinanceState } from "@/domain/finance/defaults";
import type { AccountV3, FinanceGroup, FinanceStateV3, SyncMeta } from "@/domain/finance/types";
import { getGroupTotals, getTotalAssets } from "@/domain/summary/summary";
import { AuthPanel } from "@/features/auth/AuthPanel";
import { BackupPanel } from "@/features/backup/BackupPanel";
import { AccountsPage } from "@/features/accounts/AccountsPage";
import type { ManagedCategory } from "@/features/accounts/AccountEditor";
import { ConflictDialog, type ConflictDecision } from "@/features/conflicts/ConflictDialog";
import { FxSettingsDialog } from "@/features/summary/FxSettingsDialog";
import { SummaryCard } from "@/features/summary/SummaryCard";
import { SyncPanel } from "@/features/sync/SyncPanel";
import { UpdatePanel } from "@/features/update/UpdatePanel";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import {
  createWalletGateway,
  getCloudErrorMessage,
  isCloudConfigured,
  logout,
  observeUser,
  type User,
} from "@/lib/firebase";
import { cn, formatCurrency } from "@/lib/utils";
import { ManualSyncService, type ManualSyncResult } from "@/services/sync/manual-sync";
import { SyncCoordinator } from "@/services/sync/sync-coordinator";
import type { SyncSession, SyncStatus } from "@/services/sync/sync-events";

type AppTab = FinanceGroup | "profile";

const TOTAL_VISIBILITY_KEY = "finance-tracker::hide-total-assets";
const DEVICE_ID_KEY = "finance-tracker::device-id";

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof WalletCards }> = [
  { id: "liquidity", label: "流动资金", icon: WalletCards },
  { id: "income", label: "赚钱", icon: TrendingUp },
  { id: "investment", label: "理财", icon: Landmark },
  { id: "profile", label: "个人资料", icon: Sun },
];

const localRepository = new IndexedDbFinanceRepository();
const snapshotRepository = new IndexedDbSnapshotRepository();

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getDeviceId() {
  const existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const created = createId();
  window.localStorage.setItem(DEVICE_ID_KEY, created);
  return created;
}

function createMeta(deviceId: string, localDirty = false): SyncMeta {
  return { deviceId, baseRevision: null, localDirty, lastSyncedAt: null };
}

function emptySession(state: FinanceStateV3 | null, meta: SyncMeta | null): SyncSession {
  return { status: "local-only", local: state, cloud: null, meta, error: null };
}

function context(deviceId: string): FinanceCommandContext {
  return { deviceId, now: new Date().toISOString(), createId };
}

export default function App() {
  const [deviceId] = useState(getDeviceId);
  const [platform] = useState(getRuntimePlatform);
  const [state, setState] = useState<FinanceStateV3 | null>(null);
  const stateRef = useRef<FinanceStateV3 | null>(null);
  const mutationQueue = useRef(Promise.resolve());
  const [session, setSession] = useState<SyncSession>(() => emptySession(null, null));
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [localReady, setLocalReady] = useState(false);
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState<AppTab>("liquidity");
  const [fxOpen, setFxOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);
  const { canInstall, triggerInstall } = usePwaInstall();
  const [totalAssetsHidden, setTotalAssetsHidden] = useState(
    () => window.localStorage.getItem(TOTAL_VISIBILITY_KEY) === "true",
  );

  useEffect(() => {
    window.localStorage.setItem(TOTAL_VISIBILITY_KEY, String(totalAssetsHidden));
  }, [totalAssetsHidden]);

  useEffect(() => {
    let disposed = false;
    void (async () => {
      try {
        const migration = await migrateLegacyWalletFromStorage(
          window.localStorage,
          localRepository,
          deviceId,
        );
        if (migration.status === "invalid") {
          throw new Error("旧版数据无法解析，原始数据仍保留在本机，请先导出检查。");
        }
        let wallet = migration.status === "no-legacy" ? null : migration.state;
        let meta = await localRepository.loadSyncMeta();
        if (!wallet) {
          wallet = createEmptyFinanceState(new Date().toISOString(), deviceId);
          meta = createMeta(deviceId);
          await localRepository.saveMigratedWallet(wallet, meta);
        } else if (!meta) {
          meta = createMeta(deviceId, true);
          await localRepository.saveMigratedWallet(wallet, meta);
        }
        if (disposed) return;
        stateRef.current = wallet;
        setState(wallet);
        setSession(emptySession(wallet, meta));
        setLocalReady(true);
      } catch (error) {
        if (!disposed) setMessage(error instanceof Error ? error.message : "读取本机数据失败。");
      }
    })();
    return () => {
      disposed = true;
    };
  }, [deviceId]);

  useEffect(
    () =>
      observeUser((nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
      }),
    [],
  );

  useEffect(() => {
    if (!localReady) return;
    if (!user) {
      setSession((current) => ({ ...current, status: "local-only", cloud: null, error: null }));
      return;
    }

    let disposed = false;
    setSession((current) => ({ ...current, status: "cloud-checking", error: null }));
    const coordinator = new SyncCoordinator(localRepository, createWalletGateway(deviceId));
    void coordinator
      .initialize(user.uid)
      .then((nextSession) => {
        if (disposed) return;
        if (nextSession.local) {
          stateRef.current = nextSession.local;
          setState(nextSession.local);
        }
        setSession(nextSession);
        setConflictOpen(nextSession.status === "conflict");
      })
      .catch((error) => {
        if (disposed) return;
        setSession((current) => ({
          ...current,
          status: "error",
          error: getCloudErrorMessage(error),
        }));
      });
    return () => {
      disposed = true;
    };
  }, [deviceId, localReady, user]);

  function commitLocal(command: (current: FinanceStateV3, context: FinanceCommandContext) => FinanceStateV3) {
    mutationQueue.current = mutationQueue.current
      .then(async () => {
        const current = stateRef.current;
        if (!current) return;
        const next = command(current, context(deviceId));
        if (next === current) return;
        const previousMeta = await localRepository.loadSyncMeta();
        const nextMeta: SyncMeta = {
          deviceId,
          baseRevision: previousMeta?.baseRevision ?? null,
          localDirty: true,
          lastSyncedAt: previousMeta?.lastSyncedAt ?? null,
        };
        await localRepository.saveMigratedWallet(next, nextMeta);
        stateRef.current = next;
        setState(next);
        setSession((currentSession) => ({
          ...currentSession,
          local: next,
          meta: nextMeta,
          status: user ? "local-dirty" : "local-only",
          error: null,
        }));
        setMessage("已安全保存到本机。登录不会自动覆盖这次修改。");
      })
      .catch(() => setMessage("本机保存失败，本次修改没有写入，请重试。"));
  }

  function manualSyncService() {
    return new ManualSyncService(
      localRepository,
      createWalletGateway(deviceId),
      snapshotRepository,
      { now: () => new Date().toISOString(), createId },
    );
  }

  function applySyncResult(result: ManualSyncResult) {
    if (result.status === "success") {
      stateRef.current = result.state;
      setState(result.state);
      setSession({ status: "clean", local: result.state, cloud: result.state, meta: result.meta, error: null });
      setMessage("操作完成，本机与云端已对齐。");
      return;
    }
    if (result.status === "conflict") {
      setSession((current) => ({ ...current, status: "conflict", local: result.local, cloud: result.cloud }));
      setConflictOpen(true);
      setMessage("检测到两边都有变化，系统没有覆盖任何数据。");
      return;
    }
    if (result.status === "offline") {
      setSession((current) => ({ ...current, status: "offline-pending" }));
      setMessage("当前网络不可用，本机数据仍安全保留。");
      return;
    }
    setMessage(result.status === "missing-cloud" ? "云端还没有钱包数据。" : "本机还没有可上传的数据。");
  }

  async function uploadLocal() {
    if (!user || !window.confirm("确定把当前本机数据上传到云端吗？上传前会自动备份。")) return;
    setSession((current) => ({ ...current, status: "uploading" }));
    try {
      applySyncResult(await manualSyncService().uploadLocal(user.uid));
    } catch (error) {
      setSession((current) => ({ ...current, status: "error", error: getCloudErrorMessage(error) }));
      setMessage(getCloudErrorMessage(error));
    }
  }

  async function downloadCloud() {
    if (!user || !window.confirm("确定从云端下载到本机吗？系统会先备份当前本机数据。")) return;
    setSession((current) => ({ ...current, status: "downloading" }));
    try {
      applySyncResult(await manualSyncService().downloadCloud(user.uid));
    } catch (error) {
      setSession((current) => ({ ...current, status: "error", error: getCloudErrorMessage(error) }));
      setMessage(getCloudErrorMessage(error));
    }
  }

  async function snapshot(stateToSave: FinanceStateV3) {
    await snapshotRepository.create(stateToSave, "before-merge", {
      id: createId(),
      createdAt: new Date().toISOString(),
    });
  }

  async function resolveConflict(decision: ConflictDecision, merged: FinanceStateV3 | null) {
    if (decision === "defer") {
      setConflictOpen(false);
      return;
    }
    if (!user || !session.local || !session.cloud) throw new Error("conflict-state-missing");
    await snapshot(session.local);
    await snapshot(session.cloud);

    if (decision === "keep-cloud") {
      const meta: SyncMeta = {
        deviceId,
        baseRevision: session.cloud.revision,
        localDirty: false,
        lastSyncedAt: new Date().toISOString(),
      };
      await localRepository.saveMigratedWallet(session.cloud, meta);
      stateRef.current = session.cloud;
      setState(session.cloud);
      setSession({ status: "clean", local: session.cloud, cloud: session.cloud, meta, error: null });
    } else if (decision === "keep-local") {
      const written = await createWalletGateway(deviceId).write(
        user.uid,
        session.cloud.revision,
        session.local,
      );
      const meta: SyncMeta = {
        deviceId,
        baseRevision: written.revision,
        localDirty: false,
        lastSyncedAt: new Date().toISOString(),
      };
      await localRepository.saveMigratedWallet(written, meta);
      stateRef.current = written;
      setState(written);
      setSession({ status: "clean", local: written, cloud: written, meta, error: null });
    } else if (merged) {
      const meta: SyncMeta = {
        deviceId,
        baseRevision: session.cloud.revision,
        localDirty: true,
        lastSyncedAt: session.meta?.lastSyncedAt ?? null,
      };
      await localRepository.saveMigratedWallet(merged, meta);
      stateRef.current = merged;
      setState(merged);
      setSession({ status: "local-dirty", local: merged, cloud: session.cloud, meta, error: null });
      setMessage("已合并并保存在本机，请检查后点击上传。");
    }
    setConflictOpen(false);
  }

  if (!state || !localReady) {
    return <main className="wallet-content"><p>{message || "正在读取本机钱包…"}</p></main>;
  }

  const groupTotals = getGroupTotals(state);
  const totalAssets = getTotalAssets(state);
  const activeGroup = activeTab === "profile" ? null : activeTab;
  const activeTitle = activeGroup ? state.labels.groups[activeGroup] : "个人资料";
  const syncStatus: SyncStatus = !authReady ? "auth-loading" : session.status;

  return (
    <div className="wallet-app">
      <main className="wallet-content">
        <header className="page-header">
          <p className="page-kicker">
            {activeTab === "investment" ? "INVESTMENT" : activeTab === "profile" ? "PROFILE" : "LIQUIDITY"}
          </p>
          <div className="page-title-row">
            <h1>{activeTitle}</h1>
            {activeGroup ? <strong>{formatCurrency(groupTotals[activeGroup])}</strong> : null}
          </div>
        </header>

        {activeGroup ? (
          <AccountsPage
            state={state}
            group={activeGroup}
            onAdd={(payload, category: ManagedCategory, group) =>
              commitLocal((current, commandContext) =>
                addAccount(
                  current,
                  {
                    ...payload,
                    currency: category.currency,
                    category: category.id,
                    group,
                  },
                  commandContext,
                ),
              )
            }
            onDelete={(account: AccountV3) =>
              commitLocal((current, commandContext) => deleteAccount(current, account.id, commandContext))
            }
            onRename={(account: AccountV3, name) =>
              commitLocal((current, commandContext) => renameAccount(current, account.id, name, commandContext))
            }
            onChangeBalance={(account: AccountV3, amount) =>
              commitLocal((current, commandContext) =>
                changeAccountBalance(current, account.id, amount, commandContext),
              )
            }
          />
        ) : (
          <section className="profile-panel">
            <div className="profile-icon"><UserRound /></div>
            <h2>我的钱包</h2>
            <p>所有编辑先保存在本机，登录不会自动覆盖；上传和下载由你决定。</p>
            <SummaryCard
              totalAssets={totalAssets}
              hidden={totalAssetsHidden}
              onToggle={() => setTotalAssetsHidden((hidden) => !hidden)}
            />
            {user ? (
              <SyncPanel
                email={user.email ?? "已登录"}
                status={syncStatus}
                localUpdatedAt={state.updatedAt}
                cloudUpdatedAt={session.cloud?.updatedAt ?? null}
                onUpload={() => void uploadLocal()}
                onDownload={() => void downloadCloud()}
                onLogout={() => void logout()}
              />
            ) : (
              <AuthPanel />
            )}
            {!isCloudConfigured ? <p>当前版本未配置云同步，数据仍保存在本机。</p> : null}
            {message || session.error ? <p className="text-sm text-muted-foreground">{message || session.error}</p> : null}
            {platform === "web" && canInstall ? (
              <button
                type="button"
                className="settings-button install-button"
                onClick={() => void triggerInstall().then((result) => result === "ios" && setInstallHelpOpen(true))}
              >
                <Download />
                安装到手机
              </button>
            ) : null}
            <button type="button" className="settings-button" onClick={() => setFxOpen(true)}>
              <Settings2 />
              汇率设置
            </button>
            <BackupPanel />
            <UpdatePanel platform={platform} />
            <div className="rate-list">
              <span>1 USD = {state.fxRates.USD_TO_CNY} CNY</span>
              <span>1 HKD = {state.fxRates.HKD_TO_CNY} CNY</span>
            </div>
          </section>
        )}

        <footer className="wealth-quote">
          <p>时间和注意力是最宝贵的财富</p>
          <span>Time and attention are the most precious wealth.</span>
        </footer>
      </main>

      <nav className="bottom-nav" aria-label="主导航">
        <div className="bottom-nav-inner">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={cn("bottom-nav-item", activeTab === item.id && "bottom-nav-item-active")}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <FxSettingsDialog
        open={fxOpen}
        rates={state.fxRates}
        onOpenChange={setFxOpen}
        onSave={(rates) => commitLocal((current, commandContext) => updateFxRates(current, rates, commandContext))}
      />
      <InstallAppDialog open={installHelpOpen} onOpenChange={setInstallHelpOpen} />
      {session.local && session.cloud ? (
        <ConflictDialog
          open={conflictOpen}
          local={session.local}
          cloud={session.cloud}
          deviceId={deviceId}
          onDecision={resolveConflict}
          onOpenChange={setConflictOpen}
        />
      ) : null}
    </div>
  );
}
