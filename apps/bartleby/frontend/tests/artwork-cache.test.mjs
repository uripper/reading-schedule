/** Verifies the artwork picture cache evicts its oldest entry. */
import assert from "node:assert/strict";
import test from "node:test";
import { RecentCache } from "../dist/renderer/artwork/artwork-cache.js";

test("the cache forgets the artwork used longest ago", () => {
    const CACHE = new RecentCache(10, (value) => value.length);
    CACHE.put("a", "aaaa");
    CACHE.put("b", "bbbb");
    CACHE.get("a");
    CACHE.put("c", "cccc");
    assert.equal(CACHE.get("b"), undefined);
    assert.equal(CACHE.get("a"), "aaaa");
    CACHE.put("big", "larger than the limit");
    assert.equal(CACHE.get("big"), "larger than the limit");
    assert.equal(CACHE.get("a"), undefined);
});
