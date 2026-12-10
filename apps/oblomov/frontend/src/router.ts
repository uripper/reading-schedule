/** Hash routes for the four tabs and their detail pages. */
export type Route = {
    screen: "today" | "chains" | "stats" | "plan" | "habit" | "edit" | "chain";
    id?: string;
};
export function parseRoute(hash: string): Route {
    const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
    const [screen, id] = path.split("/");
    if (screen === "habit") {
        return id === "edit"
            ? {
                  screen: "edit",
                  id: new URLSearchParams(query).get("id") ?? undefined,
              }
            : { screen: "habit", id };
    }
    if (screen === "chain") {
        return { screen: "chain", id };
    }
    const tab = (["chains", "stats", "plan"] as const).find(
        (name) => name === screen,
    );
    if (tab) {
        return { screen: tab };
    }
    return { screen: "today" };
}
