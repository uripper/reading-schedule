import type { PlannerApi, PlannerApiGlobal } from "../types/types.ts";
import { bindDialogFocus } from "./accessibility/a11y.ts";
import { errorMessage } from "./app/plan-errors.ts";
import { exportBackup } from "./backup-export.ts";
import { el } from "./dom.ts";
import {
    importHasVisiblePlannerData,
    importLoadSourceSummary,
    importResultSummary,
    importVerificationError,
} from "./help-import.ts";

const LOGS: string[] = [];
const MAX_LOG_LINES = 250;

type HelpDataActionsApi = Pick<
    PlannerApi,
    "exportAppData" | "importAppData" | "loadState" | "saveAppData"
>;
type AppDataImportResult = Awaited<
    ReturnType<HelpDataActionsApi["importAppData"]>
>;

interface HelpDataActionRefs {
    actions: HTMLElement;
    exportButton: HTMLButtonElement;
    importButton: HTMLButtonElement;
    importInput: HTMLInputElement;
}

interface HelpDialogOptions {
    beforeImport?(): Promise<void>;
}

function ts(): string {
    return new Date().toLocaleTimeString();
}

function canRenderLogs(): boolean {
    return typeof document !== "undefined";
}

const SHOW_LOGS_LABEL = "Show logs";
const HIDE_LOGS_LABEL = "Hide logs";

function renderLogs(): void {
    if (!canRenderLogs()) {
        return;
    }
    const LOG_OUTPUT = document.getElementById("logOutput");
    if (!(LOG_OUTPUT instanceof HTMLElement)) {
        return;
    }
    LOG_OUTPUT.textContent = LOGS.join("\n") || "No logs yet.";
}

export function addLog(message: string): void {
    LOGS.unshift(`[${ts()}] ${message}`);
    if (LOGS.length > MAX_LOG_LINES) {
        LOGS.pop();
    }
    renderLogs();
}

function showLogs(
    button: HTMLButtonElement,
    output: HTMLElement,
    isShown: boolean,
): void {
    const BUTTON = button;
    const OUTPUT = output;
    OUTPUT.hidden = !isShown;
    BUTTON.setAttribute("aria-expanded", String(isShown));
    if (isShown) {
        BUTTON.textContent = HIDE_LOGS_LABEL;
    } else {
        BUTTON.textContent = SHOW_LOGS_LABEL;
    }
}

/** Folds the log behind a Help button so the dialog opens on what readers need first. */
export function bindHelpLogs(): void {
    const BUTTON = el<HTMLButtonElement>("helpLogsBtn");
    const OUTPUT = el<HTMLElement>("logOutput");
    BUTTON.setAttribute("aria-controls", OUTPUT.id);
    showLogs(BUTTON, OUTPUT, false);
    BUTTON.onclick = (): void => {
        showLogs(BUTTON, OUTPUT, OUTPUT.hidden);
    };
    renderLogs();
}

function dataActionsApi(): HelpDataActionsApi | null {
    const { plannerApi: PLANNER_API } = globalThis as PlannerApiGlobal;
    if (!PLANNER_API) {
        return null;
    }
    return PLANNER_API;
}

function dataActionRefs(): HelpDataActionRefs {
    return {
        actions: el<HTMLElement>("helpDialogDataActions"),
        exportButton: el<HTMLButtonElement>("helpExportDataBtn"),
        importButton: el<HTMLButtonElement>("helpImportDataBtn"),
        importInput: el<HTMLInputElement>("helpImportDataInput"),
    };
}

function setDataActionsBusy(refs: HelpDataActionRefs, busy: boolean): void {
    const { exportButton: EXPORT_BUTTON, importButton: IMPORT_BUTTON } = refs;
    EXPORT_BUTTON.disabled = busy;
    IMPORT_BUTTON.disabled = busy;
}

function hideDataActions(refs: HelpDataActionRefs): void {
    const { actions: ACTIONS, importInput: IMPORT_INPUT } = refs;
    ACTIONS.hidden = true;
    IMPORT_INPUT.value = "";
}

function dataActionErrorMessage(error: unknown): string {
    return errorMessage(error);
}

async function exportAppDataBackup(
    api: HelpDataActionsApi,
    refs: HelpDataActionRefs,
): Promise<void> {
    setDataActionsBusy(refs, true);
    try {
        const SAVE_RESULT = await exportBackup(api);
        if (SAVE_RESULT === "canceled") {
            return;
        }
        if (SAVE_RESULT === "downloaded") {
            addLog("Exported app data backup using the download fallback.");
            return;
        }
        addLog("Exported app data backup.");
    } catch (error) {
        addLog(`Failed to export app data: ${dataActionErrorMessage(error)}`);
    } finally {
        setDataActionsBusy(refs, false);
    }
}

async function shouldReloadAfterImport(
    api: HelpDataActionsApi,
    importResult: AppDataImportResult,
): Promise<boolean> {
    addLog(importResultSummary(importResult));
    const LOAD_RESULT = await api.loadState();
    addLog(importLoadSourceSummary(LOAD_RESULT));
    const VERIFY_ERROR = importVerificationError(importResult, LOAD_RESULT);
    if (VERIFY_ERROR.length > 0) {
        addLog(VERIFY_ERROR);
        return false;
    }
    if (importHasVisiblePlannerData(importResult)) {
        return true;
    }
    addLog("Import verified, but no books or schedule data were restored.");
    return false;
}

async function importSelectedAppData(
    api: HelpDataActionsApi,
    refs: HelpDataActionRefs,
    options: HelpDialogOptions,
): Promise<void> {
    const { importInput: IMPORT_INPUT } = refs;
    const FILE = IMPORT_INPUT.files?.item(0);
    IMPORT_INPUT.value = "";
    if (!FILE) {
        return;
    }
    setDataActionsBusy(refs, true);
    try {
        await options.beforeImport?.();
        const PAYLOAD_JSON = await FILE.text();
        const IMPORT_RESULT = await api.importAppData(PAYLOAD_JSON);
        const SHOULD_RELOAD = await shouldReloadAfterImport(api, IMPORT_RESULT);
        if (!SHOULD_RELOAD) {
            setDataActionsBusy(refs, false);
            return;
        }
        globalThis.location.reload();
    } catch (error) {
        addLog(`Failed to import app data: ${dataActionErrorMessage(error)}`);
        setDataActionsBusy(refs, false);
    }
}

function bindHelpDataActions(options: HelpDialogOptions): void {
    const REFS = dataActionRefs();
    const API = dataActionsApi();
    if (!API) {
        hideDataActions(REFS);
        return;
    }
    REFS.exportButton.onclick = async (): Promise<void> => {
        await exportAppDataBackup(API, REFS);
    };
    REFS.importButton.onclick = (): void => {
        REFS.importInput.click();
    };
    REFS.importInput.onchange = async (event): Promise<void> => {
        event.stopPropagation();
        await importSelectedAppData(API, REFS, options);
    };
}

/**
 * Binds help dialog open/close controls with focus restoration behavior.
 */
export function bindHelpDialog(options: HelpDialogOptions = {}): void {
    const DLG = el<HTMLDialogElement>("helpDialog");
    const FOCUS = bindDialogFocus(DLG, {
        initialFocusSelector: "#closeHelpBtn",
    });
    bindHelpDataActions(options);
    el<HTMLButtonElement>("helpBtn").onclick = () => {
        FOCUS.rememberOpener();
        DLG.showModal();
        FOCUS.focusInitialTarget();
    };
    el<HTMLButtonElement>("closeHelpBtn").onclick = (): void => {
        FOCUS.closeAndReturnFocus();
    };
    DLG.addEventListener("cancel", (e) => {
        e.preventDefault();
        FOCUS.closeAndReturnFocus();
    });
    bindHelpLogs();
}
