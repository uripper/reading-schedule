/** Starts Oblomov in the page. */
import "../styles.css";
import { today } from "@oblomov/domain/dates";
import { mountToday } from "./today.ts";

mountToday({
    root: document,
    storage: localStorage,
    today: today(),
    newId: () => crypto.randomUUID(),
});
