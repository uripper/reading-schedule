/**
 * Decides which links complete a sign-in. The host's callback address comes from the
 * core's account status; the core checks the link itself before using it.
 */
const HANDLED_LINK = "bartleby.handledSignInLink";

export interface SignInLinks {
    /** Handles a link the reader just opened. */
    open: (url: string) => Promise<void>;
    /** Handles the last opened link, which the host keeps reporting after a page reload. */
    resume: (url: string) => Promise<void>;
}

/** Session storage survives a page reload but not an app restart. */
export function createSignInLinks(
    signInCallback: string,
    complete: (url: string) => Promise<void>,
    storage: Pick<Storage, "getItem" | "setItem">,
): SignInLinks {
    const CALLBACK_PREFIX = `${signInCallback}?`;
    let completing = false;
    async function open(url: string): Promise<void> {
        if (!url.startsWith(CALLBACK_PREFIX) || completing) {
            return;
        }
        completing = true;
        storage.setItem(HANDLED_LINK, url);
        try {
            await complete(url);
        } finally {
            completing = false;
        }
    }
    async function resume(url: string): Promise<void> {
        if (storage.getItem(HANDLED_LINK) !== url) {
            await open(url);
        }
    }
    return { open, resume };
}
