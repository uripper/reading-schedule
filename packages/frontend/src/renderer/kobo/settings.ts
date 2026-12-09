/** Renders the Kobo provider switch and file selection in Sync settings. */
import type { Preferences } from "@reading-schedule/contracts";
import { syncActionButton, syncElement } from "../sync/dom.ts";

const PROVIDER_NAME = "Kobo";
const NO_KOBO_FILE_LABEL = "No file selected";

/** Keeps existing configured readers enabled when upgrading from path-only settings. */
export function koboSyncEnabled(preferences: Partial<Preferences>): boolean {
    return preferences.koboSyncEnabled ?? Boolean(preferences.koboDatabasePath);
}

/** Creates the provider row, whose switch reveals the associated controls. */
function providerSwitch(enabled: boolean, status: HTMLElement) {
    const LABEL = syncElement("label");
    LABEL.className = "settings-row";
    const NAME = syncElement("span", PROVIDER_NAME);
    NAME.className = "settings-name";
    const ENABLE = syncElement("input");
    ENABLE.type = "checkbox";
    ENABLE.className = "switch";
    ENABLE.checked = enabled;
    ENABLE.setAttribute("aria-label", PROVIDER_NAME);
    ENABLE.setAttribute("aria-controls", "koboSyncControls");
    LABEL.append(NAME, status, ENABLE);
    return { enable: ENABLE, label: LABEL };
}

/** Creates the minimal file and retry controls, leaving persistence to the runtime. */
function providerControls() {
    const PANEL = syncElement("div");
    PANEL.id = "koboSyncControls";
    PANEL.className = "settings-row settings-kobo";
    const FILE = syncElement("p");
    FILE.className = "settings-kobo-file";
    const BROWSE = syncActionButton("Browse…");
    const CHECK = syncActionButton("Check now");
    const ACTIONS = syncElement("div");
    ACTIONS.className = "settings-kobo-actions";
    CHECK.classList.add("btn-secondary");
    ACTIONS.append(BROWSE, CHECK);
    PANEL.append(fileLocationHint(), FILE, ACTIONS);
    return {
        browse: BROWSE,
        check: CHECK,
        file: FILE,
        panel: PANEL,
        status: providerStatus(),
    };
}

/** Keeps the expected device path inside the provider's collapsible controls. */
function fileLocationHint(): HTMLParagraphElement {
    const HINT = syncElement("p", "Connect your Kobo, then choose ");
    HINT.className = "kobo-location-hint hint-text";
    HINT.append(syncElement("code", ".kobo/KoboReader.sqlite"), " on it.");
    return HINT;
}

/** Keeps connection changes and recovery messages in one live line. */
function providerStatus(): HTMLParagraphElement {
    const STATUS = syncElement("p");
    STATUS.className = "settings-status";
    STATUS.setAttribute("role", "status");
    STATUS.setAttribute("aria-atomic", "true");
    return STATUS;
}

/** Populates the Sync tab without exposing device controls on browser-only hosts. */
export function createKoboSettings(preferences: Preferences) {
    const SECTION = syncElement("section");
    SECTION.className = "item settings-group";
    const CONTROLS = providerControls();
    const SWITCH = providerSwitch(
        koboSyncEnabled(preferences),
        CONTROLS.status,
    );
    SECTION.append(SWITCH.label, CONTROLS.panel);
    const COMING_SOON = syncElement("p", "More e-readers coming soon.");
    COMING_SOON.className = "empty";
    document.getElementById("syncProviders")?.append(SECTION, COMING_SOON);
    const TAB = document.getElementById("syncSettingsTab");
    if (TAB !== null) {
        TAB.hidden = false;
    }
    const NODES = { ...CONTROLS, enable: SWITCH.enable };
    renderKoboSettings(NODES, preferences);
    return NODES;
}

/** Shows the selected database file name, or a placeholder when none is chosen. */
function koboFileLabel(databasePath: string | undefined): string {
    const FILE_NAME = databasePath?.split(/[\\/]/).at(-1) ?? "";
    if (FILE_NAME === "") {
        return NO_KOBO_FILE_LABEL;
    }
    return FILE_NAME;
}

/** Restores the persisted configuration after saves and cancelled file selections. */
export function renderKoboSettings(
    nodes: ReturnType<typeof createKoboSettings>,
    preferences: Preferences,
): void {
    const NODES = nodes;
    NODES.enable.checked = koboSyncEnabled(preferences);
    NODES.enable.setAttribute("aria-expanded", String(NODES.enable.checked));
    NODES.panel.hidden = !NODES.enable.checked;
    NODES.file.textContent = koboFileLabel(preferences.koboDatabasePath);
    NODES.file.title = preferences.koboDatabasePath ?? "";
    NODES.check.disabled = !preferences.koboDatabasePath;
    setKoboStatus(NODES.status, "");
}

/** Marks a confirmed connection while keeping recovery messages readable. */
export function setKoboStatus(status: HTMLElement, message: string): void {
    const STATUS = status;
    STATUS.textContent = message;
    STATUS.classList.toggle("is-connected", message === "Connected");
}
