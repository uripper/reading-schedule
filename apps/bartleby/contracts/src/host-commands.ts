/**
 * Command names shared by every Bartleby host (desktop and web), keyed the way the
 * frontend adapters refer to them. `host-commands.json` is the file the Rust tests
 * read; the frontend test `host-commands.test.mjs` fails when the two disagree.
 */
export const HOST_COMMANDS = {
    accountStatus: "account_status",
    accountRequestEmailLink: "account_request_email_link",
    accountStartGoogleSignIn: "account_start_google_sign_in",
    accountCompleteSignIn: "account_complete_sign_in",
    accountApplyChanges: "account_apply_changes",
    accountSyncNow: "account_sync_now",
    accountSignOut: "account_sign_out",
    accountDeleteCloudData: "account_delete_cloud_data",
    appDataExport: "app_data_export",
    appDataImport: "app_data_import",
    appDataSave: "app_data_save",
    appUpdateCheck: "app_update_check",
    booksSearch: "books_search",
    coverDownload: "cover_download",
    coverImport: "cover_import",
    koboReadProgress: "kobo_read_progress",
    planGenerate: "plan_generate",
    settingsDefaults: "settings_defaults",
    stateLoad: "state_load",
    stateRunMaintenance: "state_run_maintenance",
    stateSave: "state_save",
    windowZoomIn: "window_zoom_in",
    windowZoomOut: "window_zoom_out",
    windowZoomReset: "window_zoom_reset",
    workspaceCreate: "workspace_create",
    workspaceDelete: "workspace_delete",
    workspaceList: "workspace_list",
    workspaceLoad: "workspace_load",
    workspaceRename: "workspace_rename",
    workspaceSelect: "workspace_select",
    workspaceSetArchived: "workspace_set_archived",
    workspaceSetSessionCompletion: "workspace_set_session_completion",
    workspaceSnapshots: "workspace_snapshots",
    workspaceTransferBooks: "workspace_transfer_books",
} as const;

/** Every command name a host can be asked to run. */
export type HostCommand = (typeof HOST_COMMANDS)[keyof typeof HOST_COMMANDS];

/** Commands only the desktop app can run; the web host answers them with an error. */
export const DESKTOP_ONLY_COMMANDS: readonly HostCommand[] = [
    HOST_COMMANDS.koboReadProgress,
    HOST_COMMANDS.windowZoomIn,
    HOST_COMMANDS.windowZoomOut,
    HOST_COMMANDS.windowZoomReset,
    HOST_COMMANDS.stateRunMaintenance,
    HOST_COMMANDS.appDataSave,
    HOST_COMMANDS.appUpdateCheck,
];
