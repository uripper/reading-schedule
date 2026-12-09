/** Configures the webview build and the dev server used by Tauri. */
import { defineConfig } from "vite-plus";

function tauriDevHost(): string | undefined {
    return globalThis.process.env.TAURI_DEV_HOST;
}

function hmrConfig(host: string | undefined) {
    if (!host) {
        return undefined;
    }
    return {
        host,
        port: 1421,
        protocol: "ws",
    };
}

const TAURI_DEV_HOST = tauriDevHost();

export default defineConfig(() => ({
    base: "./",
    envPrefix: ["VITE_", "TAURI_ENV_"],

    // Keeps Vite from obscuring Rust errors.
    clearScreen: false,
    publicDir: "../../packages/frontend/public",
    // Tauri expects a fixed port, so fail if it is not available.
    server: {
        fs: {
            allow: ["../.."],
        },
        hmr: hmrConfig(TAURI_DEV_HOST),
        host: TAURI_DEV_HOST,
        port: 1420,
        strictPort: true,
        watch: {
            ignored: ["**/src-tauri/**"],
        },
    },
}));
