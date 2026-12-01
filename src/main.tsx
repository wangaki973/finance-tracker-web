import React from "react";
import ReactDOM from "react-dom/client";

import { cleanLegacyNativeWebCache } from "./app/native-cache-cleanup";
import { getRuntimePlatform, shouldRegisterServiceWorker } from "./app/platform";
import App from "./app/App";
import "./index.css";

async function bootstrap() {
  const platform = getRuntimePlatform();

  await cleanLegacyNativeWebCache(platform, {
    serviceWorker: "serviceWorker" in navigator ? navigator.serviceWorker : undefined,
    cacheStorage: "caches" in window ? window.caches : undefined,
  });

  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );

  if (shouldRegisterServiceWorker(platform) && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: "none" }).catch(() => {
        // 忽略本地开发环境中的注册失败。
      });
    });
  }
}

void bootstrap();
