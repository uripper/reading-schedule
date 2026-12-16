import assert from "node:assert/strict";
import test from "node:test";
import { ACCOUNT_STATUS_SCHEMA } from "@reading-schedule/contracts";

test("account status needs only a sign-in and never carries tokens", () => {
    const STATUS = {
        configured: true,
        email: "reader@example.com",
        signInCallback: "https://app.readbartleby.com/auth/callback",
    };
    assert.equal(ACCOUNT_STATUS_SCHEMA.safeParse(STATUS).success, true);
    assert.equal(
        ACCOUNT_STATUS_SCHEMA.safeParse({ ...STATUS, accessToken: "secret" })
            .success,
        false,
    );
});
