import { getApp, getApps, initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  setPersistence,
} from "firebase/auth";
import {
  doc,
  connectFirestoreEmulator,
  getDoc,
  getFirestore,
  onSnapshot,
  runTransaction,
} from "firebase/firestore";

import { RevisionConflictError } from "@/data/cloud/cloud-types";
import {
  createFirebaseCloudDocumentAdapter,
  FirestoreWalletGateway,
} from "@/data/cloud/firestore-wallet";
import { normalizeFinanceState, type FinanceState } from "@/lib/storage";
import { getAuthErrorCode, getAuthErrorMessage } from "@/services/auth/auth-errors";
import { AuthService, type AuthUser } from "@/services/auth/auth-gateway";
import { createFirebaseAuthProvider } from "@/services/auth/firebase-auth-gateway";
import { AuthSessionBootstrap } from "@/services/auth/session-bootstrap";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isCloudConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

const app = isCloudConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

const auth = app ? getAuth(app) : null;
const database = app ? getFirestore(app) : null;

if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true" && auth && database) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(database, "127.0.0.1", 8180);
}

const authService = auth ? new AuthService(createFirebaseAuthProvider(auth)) : null;
const authSession = auth
  ? new AuthSessionBootstrap(
      () => setPersistence(auth, browserLocalPersistence),
      () => console.warn("认证会话持久化初始化失败，将继续使用当前会话模式。"),
    )
  : null;

function requireAuthService() {
  if (!authService) throw new Error("云同步尚未配置");
  return authService;
}

function requireAuthSession() {
  if (!authSession) throw new Error("云同步尚未配置");
  return authSession;
}

function requireDatabase() {
  if (!database) throw new Error("云同步尚未配置");
  return database;
}

function walletDocument(userId: string) {
  return doc(requireDatabase(), "wallets", userId);
}

const legacyCloudBases = new Map<string, string | null>();

export function createWalletGateway(deviceId: string) {
  const firestore = requireDatabase();
  return new FirestoreWalletGateway(createFirebaseCloudDocumentAdapter(firestore), deviceId);
}

export function observeUser(callback: (user: AuthUser | null) => void) {
  if (!authService) {
    callback(null);
    return () => undefined;
  }
  return requireAuthSession().subscribe(() => authService.observe(callback));
}

export async function login(email: string, password: string) {
  return requireAuthSession().run(() => requireAuthService().signIn(email, password));
}

export async function register(email: string, password: string) {
  return requireAuthSession().run(() => requireAuthService().register(email, password));
}

export async function logout() {
  return requireAuthSession().run(() => requireAuthService().signOut());
}

export async function resetPassword(email: string) {
  return requireAuthSession().run(() => requireAuthService().sendPasswordReset(email));
}

export async function readCloudFinanceState(userId: string) {
  const snapshot = await getDoc(walletDocument(userId));
  if (!snapshot.exists()) {
    legacyCloudBases.set(userId, null);
    return null;
  }
  const state = normalizeFinanceState(snapshot.data());
  legacyCloudBases.set(userId, state?.updatedAt ?? null);
  return state;
}

export async function writeCloudFinanceState(userId: string, state: FinanceState) {
  const expectedUpdatedAt = legacyCloudBases.get(userId) ?? null;
  await runTransaction(requireDatabase(), async (transaction) => {
    const reference = walletDocument(userId);
    const snapshot = await transaction.get(reference);
    const current = snapshot.exists() ? normalizeFinanceState(snapshot.data()) : null;
    const currentUpdatedAt = current?.updatedAt ?? null;
    if (currentUpdatedAt !== expectedUpdatedAt) {
      throw new RevisionConflictError(null);
    }
    transaction.set(reference, state);
  });
  legacyCloudBases.set(userId, state.updatedAt);
}

export function observeCloudFinanceState(
  userId: string,
  onState: (state: FinanceState) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    walletDocument(userId),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const state = normalizeFinanceState(snapshot.data());
      if (state) {
        legacyCloudBases.set(userId, state.updatedAt);
        onState(state);
      }
    },
    (error) => onError(error),
  );
}

export function getCloudErrorMessage(error: unknown) {
  if (getAuthErrorCode(error)) {
    return getAuthErrorMessage(error);
  }
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  const messages: Record<string, string> = {
    "auth/email-already-in-use": "这个邮箱已经注册，请直接登录。",
    "auth/invalid-credential": "邮箱或密码不正确。",
    "auth/invalid-email": "邮箱格式不正确。",
    "auth/weak-password": "密码至少需要 6 位。",
    "auth/network-request-failed": "网络连接失败，请检查网络后重试。",
    "permission-denied": "没有访问这份云端数据的权限。",
    "cloud-revision-conflict": "云端已有新版本，请先比较后再决定上传或下载。",
  };
  if (error instanceof RevisionConflictError) return messages["cloud-revision-conflict"];
  return messages[code] ?? "操作失败，请稍后重试。";
}

export type User = AuthUser;
