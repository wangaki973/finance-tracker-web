import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myfinance.tracker',
  appName: '我的钱包',
  webDir: 'dist',
  server: {
    // 使用旧 Service Worker 未缓存过的入口启动，再由新版代码安全清理遗留页面缓存。
    appStartPath: '/index.html?native-shell=2'
  },
  android: {
    // 仅用于让旧版 Service Worker 的最后一次请求命中 APK 本地资源；新版启动后会立即注销它。
    resolveServiceWorkerRequests: true
  }
};

export default config;
