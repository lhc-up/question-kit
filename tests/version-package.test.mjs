import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { versionPackage } from "../scripts/version-package.mjs";
import { planRelease } from "../packages/wj-core/config/release-contract.mjs";
import { readChangesetStatus } from "../packages/wj-core/scripts/changeset-status.mjs";

test("real Changesets consumes initial history into alpha and increments the next prerelease", async () => {
    const root = await mkdtemp(join(tmpdir(), "question-kit-version-test-"));
    try {
        await mkdir(join(root, ".changeset"));
        await cp(
            new URL(
                "../packages/wj-core/.changeset/config.json",
                import.meta.url,
            ),
            join(root, ".changeset/config.json"),
        );
        await writeFile(
            join(root, "package.json"),
            JSON.stringify({
                name: "@liyun-fe/wj-core",
                version: "0.0.0",
                private: false,
                license: "MIT",
            }),
        );
        await writeFile(
            join(root, "package-lock.json"),
            JSON.stringify({
                version: "0.0.0",
                packages: { "": { version: "0.0.0", license: "MIT" } },
            }),
        );
        await writeFile(
            join(root, "CHANGELOG.md"),
            "# Changelog\n\n## Unreleased\n",
        );
        await writeFile(
            join(root, ".changeset/initial.md"),
            '---\n"@liyun-fe/wj-core": minor\n---\n\nInitial feature summary stays intact.\n',
        );
        const cli = fileURLToPath(
            new URL(
                "../packages/wj-core/node_modules/@changesets/cli/bin.js",
                import.meta.url,
            ),
        );
        const initial = await versionPackage(root, { cli, planRelease });
        assert.equal(initial.targetVersion, "0.0.1-alpha.0");
        await assert.rejects(readFile(join(root, ".changeset/initial.md")), {
            code: "ENOENT",
        });
        assert.match(
            await readFile(join(root, ".changeset/pre/initial.md"), "utf8"),
            /Initial feature summary stays intact/u,
        );
        assert.match(
            await readFile(join(root, "CHANGELOG.md"), "utf8"),
            /0\.0\.1-alpha\.0/u,
        );
        const pre = JSON.parse(
            await readFile(join(root, ".changeset/pre.json"), "utf8"),
        );
        assert.equal(pre.mode, "pre");
        assert.equal(pre.tag, "alpha");
        await writeFile(
            join(root, ".changeset/followup.md"),
            '---\n"@liyun-fe/wj-core": minor\n---\n\nFollow-up additive API.\n',
        );
        const next = await versionPackage(root, { cli, planRelease });
        assert.equal(next.targetVersion, "0.0.1-alpha.1");
        assert.match(
            await readFile(join(root, ".changeset/pre/followup.md"), "utf8"),
            /: minor/u,
        );
        const status = await readChangesetStatus(root, {
            additionalChangesets: [".changeset/pre/followup.md"],
        });
        assert.equal(
            status.releases.find((entry) => entry.name === "@liyun-fe/wj-core")
                ?.type,
            "minor",
        );
        const lock = JSON.parse(
            await readFile(join(root, "package-lock.json"), "utf8"),
        );
        assert.equal(lock.packages[""].version, next.targetVersion);
        assert.equal(lock.version, next.targetVersion);
    } finally {
        await rm(root, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        });
    }
});
