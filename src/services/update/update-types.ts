import type { RuntimePlatform } from "@/app/platform";

export type AppRelease = {
  versionName: string;
  versionCode: number;
  minimumVersionCode: number;
  apkUrl: string;
  sha256: string;
  notes: string[];
};

export type CurrentAppVersion = {
  versionName: string;
  versionCode: number;
  platform: RuntimePlatform;
};

export type UpdateCheckResult =
  | { status: "unsupported"; message: string }
  | { status: "up-to-date"; current: CurrentAppVersion; release: AppRelease }
  | { status: "available"; current: CurrentAppVersion; release: AppRelease; required: boolean }
  | { status: "error"; message: string };

export type ReleaseManifestClient = {
  fetchManifest(): Promise<unknown>;
};
