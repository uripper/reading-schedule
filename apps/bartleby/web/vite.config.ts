/** Builds and serves the browser app. */
import { defineConfig } from "vite-plus";

const WEB_HOST = "127.0.0.1";
const WEB_PORT = 4174;

export default defineConfig({
    // Absolute, so the page also loads its files at /auth/callback.
    base: "/",
    build: {
        emptyOutDir: true,
        outDir: "dist",
    },
    preview: {
        host: WEB_HOST,
        port: WEB_PORT,
        strictPort: true,
    },
    server: {
        fs: {
            allow: ["../../.."],
        },
        host: WEB_HOST,
        port: WEB_PORT,
        strictPort: true,
    },
    worker: {
        format: "es",
    },
});
