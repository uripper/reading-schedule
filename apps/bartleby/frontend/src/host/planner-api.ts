/**
 * Planner API assembled over an AppHost, shared by the desktop and web hosts.
 */

import type {
    PlanGeneratePayload,
    PlannerApi,
    PlannerApiGlobal,
    PlannerResult,
    PlannerSaveResult,
    PlannerSettings,
    PlannerStateLoadResult,
    PlannerStateSnapshot,
    WorkspaceLoadMeta,
} from "@reading-schedule/contracts";
import {
    HOST_COMMANDS,
    parsePlanGenerateResult,
    parseWorkspaceLoadMeta,
    parseDefaultSettings,
} from "@reading-schedule/contracts";
import type { AppHost } from "./host.ts";
import { createSearchApi } from "./search-api.ts";
import {
    createWorkspaceApi,
    rememberLoadedWorkspace,
    saveWorkspaceState,
} from "./workspace-api.ts";

function globalPlannerApi(): PlannerApiGlobal {
    return globalThis as PlannerApiGlobal;
}

type AppDataExportResult = Awaited<ReturnType<PlannerApi["exportAppData"]>>;
type AppDataImportResult = Awaited<ReturnType<PlannerApi["importAppData"]>>;

function createDataTransferApi(
    host: AppHost,
): Pick<PlannerApi, "exportAppData" | "importAppData"> {
    return {
        async exportAppData(): Promise<AppDataExportResult> {
            return await host.invoke<AppDataExportResult>(
                HOST_COMMANDS.appDataExport,
            );
        },
        async importAppData(payloadJson: string): Promise<AppDataImportResult> {
            return await host.invoke<AppDataImportResult>(
                HOST_COMMANDS.appDataImport,
                {
                    payloadJson,
                },
            );
        },
    };
}

function createCoverApi(
    host: AppHost,
): Pick<PlannerApi, "downloadCover" | "resolveCoverSrc" | "saveUploadedCover"> {
    return {
        async downloadCover(
            url: string | undefined,
            bookId: string | undefined,
        ): Promise<string> {
            const COVER_PATH = await host.invoke<string>(
                HOST_COMMANDS.coverDownload,
                { bookId, url },
            );
            return host.resolveCoverSrc(COVER_PATH);
        },
        resolveCoverSrc: (src) => host.resolveCoverSrc(src),
        async saveUploadedCover(
            dataUrl: string | undefined,
            bookId: string | undefined,
        ): Promise<string> {
            const COVER_PATH = await host.invoke<string>(
                HOST_COMMANDS.coverImport,
                { bookId, dataUrl },
            );
            return host.resolveCoverSrc(COVER_PATH);
        },
    };
}

function createPlanApi(
    host: AppHost,
): Pick<PlannerApi, "defaultSettings" | "generate"> {
    return {
        async generate(
            payload: PlanGeneratePayload,
        ): Promise<Pick<PlannerResult, "schedule" | "summary">> {
            const RESULT = await host.invoke<unknown>(
                HOST_COMMANDS.planGenerate,
                {
                    payload,
                },
            );
            return parsePlanGenerateResult(RESULT);
        },
        async defaultSettings(): Promise<PlannerSettings> {
            const RESULT = await host.invoke<unknown>(
                HOST_COMMANDS.settingsDefaults,
            );
            return parseDefaultSettings(RESULT);
        },
    };
}

/** Validates workspace metadata of a startup load, when the host sent any. */
function parsedLoadMeta(meta: unknown): WorkspaceLoadMeta | undefined {
    if (meta === undefined || meta === null) {
        return undefined;
    }
    return parseWorkspaceLoadMeta(meta);
}

function createStateApi(
    host: AppHost,
): Pick<PlannerApi, "loadState" | "saveState"> {
    return {
        async loadState(): Promise<PlannerStateLoadResult> {
            const RESULT = await host.invoke<PlannerStateLoadResult>(
                HOST_COMMANDS.stateLoad,
            );
            rememberLoadedWorkspace(parsedLoadMeta(RESULT.workspace));
            return RESULT;
        },
        async saveState(
            state: PlannerStateSnapshot,
        ): Promise<PlannerSaveResult> {
            return await saveWorkspaceState(
                (command, args) => host.invoke(command, args),
                state,
            );
        },
    };
}

/** Hosts without native zoom leave zoom to the browser, so these change nothing. */
function browserZoomApi(): Pick<
    PlannerApi,
    "zoomIn" | "zoomOut" | "zoomReset"
> {
    const UNCHANGED_ZOOM = 1;
    return {
        zoomIn: async () => UNCHANGED_ZOOM,
        zoomOut: async () => UNCHANGED_ZOOM,
        zoomReset: async () => UNCHANGED_ZOOM,
    };
}

function createPlannerApi(host: AppHost): PlannerApi {
    return {
        nativeZoom: host.nativeZoom,
        ...browserZoomApi(),
        ...host.native,
        ...createDataTransferApi(host),
        ...createCoverApi(host),
        ...createPlanApi(host),
        ...createSearchApi((command, args) => host.invoke(command, args)),
        ...createStateApi(host),
        workspaces: createWorkspaceApi((command, args) =>
            host.invoke(command, args),
        ),
    };
}

/** Publishes the planner API the shared renderer reads from `globalThis.plannerApi`. */
export function installPlannerApi(host: AppHost): void {
    globalPlannerApi().plannerApi = createPlannerApi(host);
}
