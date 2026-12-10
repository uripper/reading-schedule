/** Starts Oblomov in the page. */
import "../styles.css";
import { today } from "@oblomov/domain/dates";
import { mountApp } from "./app.ts";

mountApp({
    root: document,
    storage: localStorage,
    day: today(),
    newId: () => crypto.randomUUID(),
});
