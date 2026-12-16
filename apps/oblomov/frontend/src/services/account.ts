/** Sign-in and sync actions exposed to the Account screen. */
export interface AccountStatus {
    available: boolean;
    email: string | null;
    syncing: boolean;
    lastSync: number | null;
    error: string | null;
    message: string | null;
}

export interface AccountService {
    current(): AccountStatus;
    subscribe(listener: () => void): void;
    start(): void;
    signInWithGoogle(): Promise<void>;
    sendEmailLink(email: string): Promise<void>;
    syncNow(): Promise<void>;
    signOut(): Promise<void>;
}

export function unavailableAccount(): AccountService {
    const status: AccountStatus = {
        available: false,
        email: null,
        syncing: false,
        lastSync: null,
        error: null,
        message: null,
    };
    return {
        current: () => status,
        subscribe: () => undefined,
        start: () => undefined,
        signInWithGoogle: () => Promise.resolve(),
        sendEmailLink: () => Promise.resolve(),
        syncNow: () => Promise.resolve(),
        signOut: () => Promise.resolve(),
    };
}
