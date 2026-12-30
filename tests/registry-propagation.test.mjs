import assert from "node:assert/strict";
import test from "node:test";
import { retryRegistryView } from "../packages/wj-core/scripts/registry-propagation.mjs";

test("retries an npm E404 until the newly published version is visible", async () => {
    let attempts = 0;
    const delays = [];
    const result = await retryRegistryView(
        async () => {
            attempts += 1;
            if (attempts < 3) {
                const error = new Error("npm view failed");
                error.stdout = '{"error":{"code":"E404"}}';
                throw error;
            }
            return { version: "0.0.1-alpha.0" };
        },
        {
            delayMs: 10,
            maxAttempts: 3,
            sleep: async (delay) => delays.push(delay),
        },
    );

    assert.deepEqual(result, { version: "0.0.1-alpha.0" });
    assert.equal(attempts, 3);
    assert.deepEqual(delays, [10, 10]);
});

test("does not retry registry errors other than E404", async () => {
    let attempts = 0;

    await assert.rejects(
        retryRegistryView(async () => {
            attempts += 1;
            const error = new Error("npm view failed");
            error.stdout = '{"error":{"code":"E401"}}';
            throw error;
        }),
        /npm view failed/u,
    );
    assert.equal(attempts, 1);
});

test("stops retrying after the configured number of registry checks", async () => {
    let attempts = 0;

    await assert.rejects(
        retryRegistryView(
            async () => {
                attempts += 1;
                const error = new Error("npm view failed");
                error.stdout = '{"error":{"code":"E404"}}';
                throw error;
            },
            { maxAttempts: 2, sleep: async () => {} },
        ),
        /npm view failed/u,
    );
    assert.equal(attempts, 2);
});
