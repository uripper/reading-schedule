import assert from "node:assert/strict";
import test from "node:test";
import {
    ACCOUNT_STATUS_SCHEMA,
    ACCOUNT_SIGN_IN_RESULT_SCHEMA,
} from "@reading-schedule/contracts";

test("account boundary accepts only safe status and one-time key shapes", () => {
    assert.equal(
        ACCOUNT_STATUS_SCHEMA.safeParse({
            configured: true,
            email: "reader@example.com",
            hasRecoveryKey: false,
        }).success,
        true,
    );
    assert.equal(
        ACCOUNT_STATUS_SCHEMA.safeParse({
            configured: true,
            email: "reader@example.com",
            hasRecoveryKey: false,
            accessToken: "secret",
        }).success,
        false,
    );
    assert.equal(
        ACCOUNT_SIGN_IN_RESULT_SCHEMA.safeParse({
            email: "reader@example.com",
            recoveryKey: null,
            needsRecoveryKey: true,
        }).success,
        true,
    );
});
