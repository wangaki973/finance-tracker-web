import type { RuntimePlatform } from "@/app/platform";

type ServiceWorkerRegistrationLike = {
  unregister(): Promise<boolean>;
};

type ServiceWorkerContainerLike = {
  getRegistrations(): Promise<readonly ServiceWorkerRegistrationLike[]>;
};

type CacheStorageLike = {
  keys(): Promise<string[]>;
  delete(cacheName: string): Promise<boolean>;
};

type NativeCacheCleanupDependencies = {
  serviceWorker?: ServiceWorkerContainerLike;
  cacheStorage?: CacheStorageLike;
};

export type NativeCacheCleanupResult = {
  registrationsRemoved: number;
  cachesRemoved: number;
};

const WALLET_CACHE_PREFIX = "finance-tracker";

export async function cleanLegacyNativeWebCache(
  platform: RuntimePlatform,
  dependencies: NativeCacheCleanupDependencies,
): Promise<NativeCacheCleanupResult> {
  if (platform !== "android") {
    return { registrationsRemoved: 0, cachesRemoved: 0 };
  }

  const registrations = dependencies.serviceWorker
    ? await dependencies.serviceWorker.getRegistrations().catch(() => [])
    : [];
  const registrationResults = await Promise.allSettled(
    registrations.map((registration) => registration.unregister()),
  );

  const cacheNames = dependencies.cacheStorage
    ? await dependencies.cacheStorage.keys().catch(() => [])
    : [];
  const walletCacheNames = cacheNames.filter((cacheName) => cacheName.startsWith(WALLET_CACHE_PREFIX));
  const cacheResults = dependencies.cacheStorage
    ? await Promise.allSettled(walletCacheNames.map((cacheName) => dependencies.cacheStorage!.delete(cacheName)))
    : [];

  return {
    registrationsRemoved: registrationResults.filter(
      (result) => result.status === "fulfilled" && result.value,
    ).length,
    cachesRemoved: cacheResults.filter((result) => result.status === "fulfilled" && result.value).length,
  };
}
