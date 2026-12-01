import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
export default defineConfig({
    // 网页可使用子路径；Android 构建始终使用默认根路径并打包本地资源。
    base: process.env.VITE_BASE_PATH || "/",
    plugins: [react(), tsconfigPaths()],
});
