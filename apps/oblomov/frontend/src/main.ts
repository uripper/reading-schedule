/** Starts Oblomov in the page. */
import "../styles.css";
import { today } from "@oblomov/domain/dates";
import { mountApp } from "./app.ts";
import { createSupabaseAccount } from "./services/supabase-account.ts";

mountApp({
    root: document,
    storage: localStorage,
    today,
    newId: () => crypto.randomUUID(),
    accountFactory: createSupabaseAccount,
});
