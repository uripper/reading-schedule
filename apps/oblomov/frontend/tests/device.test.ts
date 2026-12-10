import { describe, expect, it } from "vite-plus/test";
import { notificationId } from "../src/services/device.ts";

describe("notification IDs", () => {
    it("keeps each reminder key stable and distinct", () => {
        expect(notificationId("rem|2026-12-10|08:00|abc")).toBe(
            notificationId("rem|2026-12-10|08:00|abc"),
        );
        expect(notificationId("rem|2026-12-10|08:00|abc")).not.toBe(
            notificationId("rem|2026-12-11|08:00|abc"),
        );
        expect(notificationId("timer|h1")).toBeGreaterThan(0);
    });
});
