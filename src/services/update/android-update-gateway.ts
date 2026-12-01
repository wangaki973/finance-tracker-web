import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";

import type { AppRelease, CurrentAppVersion } from "@/services/update/update-types";

export type DownloadedPackage = { path: string; sha256: string };
export type DownloadProgress = { downloadedBytes: number; totalBytes: number };

type AppUpdateNativePlugin = {
  getCurrentVersion(): Promise<{ versionCode: number; versionName: string }>;
  download(options: { url: string; sha256: string }): Promise<DownloadedPackage>;
  requestInstall(): Promise<{ status: "permission-required" | "opened" }>;
  addListener(
    eventName: "downloadProgress",
    listener: (progress: DownloadProgress) => void,
  ): Promise<PluginListenerHandle>;
};

const NativeAppUpdate = registerPlugin<AppUpdateNativePlugin>("AppUpdate");

export class AndroidUpdateGateway {
  async getCurrentVersion(): Promise<CurrentAppVersion> {
    const version = await NativeAppUpdate.getCurrentVersion();
    return { ...version, platform: "android" };
  }

  download(release: AppRelease): Promise<DownloadedPackage> {
    return NativeAppUpdate.download({ url: release.apkUrl, sha256: release.sha256 });
  }

  observeDownload(listener: (progress: DownloadProgress) => void) {
    return NativeAppUpdate.addListener("downloadProgress", listener);
  }

  requestInstall() {
    return NativeAppUpdate.requestInstall();
  }
}
