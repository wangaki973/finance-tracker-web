import { Capacitor } from "@capacitor/core";

export type RuntimePlatform = "web" | "android" | "ios";

export type PlatformReader = {
  getPlatform(): string;
  isNativePlatform(): boolean;
};

export function getRuntimePlatform(reader: PlatformReader = Capacitor): RuntimePlatform {
  if (!reader.isNativePlatform()) return "web";
  return reader.getPlatform() === "android" ? "android" : "ios";
}

export function shouldRegisterServiceWorker(platform: RuntimePlatform) {
  return platform === "web";
}

export function supportsApkUpdates(platform: RuntimePlatform) {
  return platform === "android";
}
