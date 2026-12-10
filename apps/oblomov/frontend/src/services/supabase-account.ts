/** Supabase Auth, native callbacks, and scheduled record sync. */
import { authParams } from "@oblomov/domain/sync";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Store } from "../store.ts";
import {
    unavailableAccount,
    type AccountService,
    type AccountStatus,
} from "./account.ts";
import { clearSyncBase, syncOnce } from "./supabase-sync.ts";

const native = () => "__TAURI_INTERNALS__" in globalThis;
const redirectTo = () =>
    native() ? "oblomov://auth" : `${location.origin}${location.pathname}`;
const messageOf = (error: unknown) =>
    error instanceof Error ? error.message : "Something went wrong.";

function clientFromBuild(): SupabaseClient | null {
    const url = import.meta.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
    const key = import.meta.env.EXPO_PUBLIC_SUPABASE_KEY?.trim();
    return url && key
        ? createClient(url, key, {
              auth: {
                  flowType: "pkce",
                  detectSessionInUrl: false,
                  persistSession: true,
              },
          })
        : null;
}

export function createSupabaseAccount(
    store: Store,
    storage: Storage,
): AccountService {
    const client = clientFromBuild();
    return client
        ? new ConnectedAccount(client, store, storage)
        : unavailableAccount();
}

class ConnectedAccount implements AccountService {
    private readonly client: SupabaseClient;
    private readonly store: Store;
    private readonly storage: Storage;
    private status: AccountStatus = {
        available: true,
        email: null,
        syncing: false,
        lastSync: null,
        error: null,
        message: null,
    };
    private userId: string | null = null;
    private applying = false;
    private running: Promise<void> | null = null;
    private pending: Promise<unknown> | null = null;
    private again = false;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private readonly listeners = new Set<() => void>();

    public constructor(client: SupabaseClient, store: Store, storage: Storage) {
        this.client = client;
        this.store = store;
        this.storage = storage;
    }
    public current(): AccountStatus {
        return this.status;
    }
    public subscribe(listener: () => void): void {
        this.listeners.add(listener);
    }
    private update(change: Partial<AccountStatus>): void {
        this.status = { ...this.status, ...change };
        for (const listener of this.listeners) {
            listener();
        }
    }
    private fail(error: unknown): void {
        this.update({ error: messageOf(error), syncing: false });
    }

    private async drain(userId: string): Promise<void> {
        this.again = false;
        this.applying = true;
        const changed = await syncOnce({
            client: this.client,
            store: this.store,
            storage: this.storage,
            userId,
        });
        this.applying = false;
        if (changed) {
            this.again = true;
        }
        if (this.again) {
            await this.drain(userId);
        }
    }

    public async syncNow(): Promise<void> {
        if (this.running) {
            this.again = true;
            await this.running;
            return;
        }
        const userId = this.userId;
        if (!userId) {
            return;
        }
        this.update({ syncing: true, error: null, message: null });
        this.running = this.runSync(userId);
        await this.running;
    }
    private async runSync(userId: string): Promise<void> {
        try {
            await this.drain(userId);
            this.update({ lastSync: Date.now(), syncing: false });
        } catch (error) {
            this.applying = false;
            this.fail(error);
        } finally {
            this.running = null;
        }
    }

    private async handleRedirect(url: string): Promise<void> {
        if (
            !url.startsWith("oblomov://auth") &&
            new URL(url).origin !== location.origin
        ) {
            return;
        }
        const params = authParams(url);
        if (params.error_description) {
            this.fail(new Error(params.error_description));
            return;
        }
        if (!params.code) {
            return;
        }
        const { error } = await this.client.auth.exchangeCodeForSession(
            params.code,
        );
        if (error) {
            this.fail(error);
            return;
        }
        if (!native()) {
            history.replaceState(null, "", `${location.pathname}#/account`);
        }
        this.update({ message: "Signed in." });
    }

    public async signInWithGoogle(): Promise<void> {
        this.update({ error: null, message: null });
        try {
            const { data, error } = await this.client.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: redirectTo(),
                    skipBrowserRedirect: true,
                },
            });
            if (error) {
                throw error;
            }
            if (native()) {
                await openUrl(data.url);
            } else {
                location.assign(data.url);
            }
        } catch (error) {
            this.fail(error);
        }
    }
    public async sendEmailLink(email: string): Promise<void> {
        if (!email.includes("@")) {
            this.fail(new Error("Enter an email address."));
            return;
        }
        this.update({ error: null, message: null });
        try {
            const { error } = await this.client.auth.signInWithOtp({
                email,
                options: { emailRedirectTo: redirectTo() },
            });
            if (error) {
                throw error;
            }
            this.update({ message: `Sign-in link sent to ${email}.` });
        } catch (error) {
            this.fail(error);
        }
    }
    public async signOut(): Promise<void> {
        try {
            const signedOutUserId = this.userId;
            const { error } = await this.client.auth.signOut();
            if (error) {
                throw error;
            }
            if (signedOutUserId) {
                clearSyncBase(this.storage, signedOutUserId);
            }
            this.userId = null;
            this.update({
                email: null,
                lastSync: null,
                error: null,
                message: null,
            });
        } catch (error) {
            this.fail(error);
        }
    }

    private async startNative(): Promise<void> {
        try {
            const urls = await getCurrent();
            await Promise.all(
                (urls ?? []).map((url) => this.handleRedirect(url)),
            );
            await onOpenUrl((opened) => {
                this.pending = Promise.all(
                    opened.map((url) => this.handleRedirect(url)),
                ).catch((error: unknown) => this.fail(error));
            });
        } catch (error) {
            this.fail(error);
        }
    }
    public start(): void {
        this.client.auth.onAuthStateChange((_event, session) => {
            this.userId = session?.user.id ?? null;
            this.update({ email: session?.user.email ?? null });
            if (session) {
                setTimeout(() => {
                    this.pending = this.syncNow();
                }, 0);
            }
        });
        this.store.subscribe(() => {
            if (this.applying || !this.userId) {
                return;
            }
            clearTimeout(this.timer);
            this.timer = setTimeout(() => {
                this.pending = this.syncNow();
            }, 1200);
        });
        if (native()) {
            this.pending = this.startNative();
        } else {
            this.pending = this.handleRedirect(location.href).catch(
                (error: unknown) => this.fail(error),
            );
        }
    }
}
