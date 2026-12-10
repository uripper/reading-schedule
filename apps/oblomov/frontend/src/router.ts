/** Hash routes for the tabs and their detail pages. */
import type { DateKey } from "@oblomov/domain/types";

export type Route = {
    screen:
        | "today"
        | "chains"
        | "stats"
        | "plan"
        | "account"
        | "habit"
        | "edit"
        | "chain";
    id?: string;
    /** The day a habit page is logging. */
    day?: DateKey;
};

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/u;

/** A hash that names a screen. In-page anchors such as the skip link (`#mainContent`) are not routes. */
export const isRoute = (hash: string): boolean =>
    hash === "" || hash === "#" || hash.startsWith("#/");

function habitRoute(id: string | undefined, query: string): Route {
    const params = new URLSearchParams(query);
    if (id === "edit") {
        return { screen: "edit", id: params.get("id") ?? undefined };
    }
    const day = params.get("day");
    return day && DAY_KEY.test(day)
        ? { screen: "habit", id, day }
        : { screen: "habit", id };
}

export function parseRoute(hash: string): Route {
    const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
    const [screen, id] = path.split("/");
    if (screen === "habit") {
        return habitRoute(id, query);
    }
    if (screen === "chain") {
        return { screen: "chain", id };
    }
    const tab = (["chains", "stats", "plan", "account"] as const).find(
        (name) => name === screen,
    );
    if (tab) {
        return { screen: tab };
    }
    return { screen: "today" };
}
