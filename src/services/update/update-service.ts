import type {
  AppRelease,
  CurrentAppVersion,
  ReleaseManifestClient,
  UpdateCheckResult,
} from "@/services/update/update-types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseReleaseManifest(value: unknown): AppRelease | null {
  if (!isRecord(value)) return null;
  if (typeof value.versionName !== "string" || !value.versionName.trim()) return null;
  if (!Number.isInteger(value.versionCode) || Number(value.versionCode) <= 0) return null;
  if (!Number.isInteger(value.minimumVersionCode) || Number(value.minimumVersionCode) <= 0) return null;
  if (Number(value.minimumVersionCode) > Number(value.versionCode)) return null;
  if (typeof value.apkUrl !== "string") return null;
  try {
    if (new URL(value.apkUrl).protocol !== "https:") return null;
  } catch {
    return null;
  }
  if (typeof value.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(value.sha256)) return null;
  if (!Array.isArray(value.notes) || !value.notes.every((note) => typeof note === "string" && note.trim())) {
    return null;
  }
  return {
    versionName: value.versionName.trim(),
    versionCode: Number(value.versionCode),
    minimumVersionCode: Number(value.minimumVersionCode),
    apkUrl: value.apkUrl,
    sha256: value.sha256.toLowerCase(),
    notes: value.notes.map((note) => note.trim()),
  };
}

export class HttpReleaseManifestClient implements ReleaseManifestClient {
  constructor(private readonly manifestUrl: string) {}

  async fetchManifest(): Promise<unknown> {
    const response = await fetch(this.manifestUrl, { cache: "no-store" });
    if (!response.ok) throw new Error("manifest-request-failed");
    return response.json() as Promise<unknown>;
  }
}

export class UpdateService {
  constructor(private readonly manifests: ReleaseManifestClient) {}

  async check(current: CurrentAppVersion): Promise<UpdateCheckResult> {
    if (current.platform !== "android") {
      return { status: "unsupported", message: "电脑网页不支持 APK 更新。" };
    }
    try {
      const release = parseReleaseManifest(await this.manifests.fetchManifest());
      if (!release) return { status: "error", message: "版本信息格式错误，已停止更新。" };
      if (release.versionCode <= current.versionCode) {
        return { status: "up-to-date", current, release };
      }
      return {
        status: "available",
        current,
        release,
        required: current.versionCode < release.minimumVersionCode,
      };
    } catch {
      return { status: "error", message: "暂时无法获取版本信息，请稍后重试。" };
    }
  }
}
