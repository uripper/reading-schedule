/**
 * Persona: a security engineer. Everything that crosses a boundary (backup files, synced rows, auth redirects,
 * exported CSV) is hostile until checked.
 */
import { afterEach, describe, expect, it } from "vite-plus/test";
import { fromBackup } from "../src/backup.ts";
import { toCsv } from "../src/export.ts";
import { authParams, fromEntries } from "../src/sync.ts";
import { makeHabit } from "./fixtures.ts";

const DAY = "2026-12-10";
const csvRow = (name: string): string =>
    toCsv([makeHabit({ name })], { h1: { [DAY]: { value: 1 } } }).split(
        "\n",
    )[1] ?? "";

describe("Security engineer: CSV export", () => {
    it("quotes names with commas", () => {
        expect(csvRow("Read, then write")).toBe(
            `${DAY},"Read, then write",1,,`,
        );
    });

    it("neutralises a habit name a spreadsheet would run as a formula", () => {
        expect(csvRow("=HYPERLINK(1)")).not.toContain(",=HYPERLINK");
    });

    it("quotes a name with a carriage return so it can't split the row", () => {
        expect(csvRow("Read\rwrite")).toContain('"Read\rwrite"');
    });
});

describe("Security engineer: restoring a backup", () => {
    it("rejects text that is not JSON", () => {
        expect(() => fromBackup("not json")).toThrow("Not a habit backup");
    });

    it("rejects habits that are not habits", () => {
        expect(() =>
            fromBackup('{"app":"habit-track","version":1,"habits":[null]}'),
        ).toThrow();
    });

    it("rejects a backup from a newer version it can't read", () => {
        expect(() =>
            fromBackup('{"app":"habit-track","version":99,"habits":[]}'),
        ).toThrow();
    });
});

describe("Security engineer: synced records", () => {
    afterEach(() => {
        Reflect.deleteProperty(Object.prototype, "polluted");
    });

    it("never writes a synced record onto Object.prototype", () => {
        fromEntries({ "log:__proto__:polluted": { t: 1, v: { value: 1 } } });
        expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
    });

    it("reads an auth redirect with broken percent-encoding without crashing", () => {
        expect(() =>
            authParams("oblomov://auth#access_token=%E0%A4%A&type=magiclink"),
        ).not.toThrow();
    });
});
