/** Identifies mobile builds using the platform supplied by the Tauri CLI. */
export const IS_MOBILE =
    import.meta.env.TAURI_ENV_PLATFORM === "android" ||
    import.meta.env.TAURI_ENV_PLATFORM === "ios";
