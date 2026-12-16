/** Builds Oblomov's page, which the desktop host and a future web host serve. */
import { defineConfig } from "vite-plus";

// Tauri's dev window loads this port, so it must not move.
const DEV_PORT = 1430;

export default defineConfig({
    envDir: "..",
    envPrefix: ["VITE_", "EXPO_PUBLIC_"],
    // Hosts serve the build from any path.
    base: "./",
    build: {
        outDir: "dist",
        target: "chrome120",
    },
    server: {
        fs: { allow: ["../../.."] },
        port: DEV_PORT,
        strictPort: true,
    },
    test: {
        environment: "happy-dom",
    },
});
