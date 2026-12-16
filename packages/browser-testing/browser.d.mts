/** A DevTools connection to one page. */
export interface DevToolsClient {
    command(method: string, params?: object): Promise<unknown>;
}

/** A running Chromium with one page. */
export interface BrowserControls {
    evaluate(expression: string): Promise<unknown>;
    viewport(width: number, height?: number): Promise<void>;
    command(method: string, params?: object): Promise<unknown>;
    close(): Promise<void>;
}

export function pause(milliseconds: number): Promise<void>;

export function openBrowser(
    chrome: string,
    load: (client: DevToolsClient, directory: string) => Promise<void>,
): Promise<BrowserControls>;
