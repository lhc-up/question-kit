import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { findConsumedPrereleaseChangesets } from "../packages/wj-core/scripts/consumed-changesets.mjs";

test("only newly archived changesets for the current prerelease count as release evidence", async () => {
    const root = await mkdtemp(join(tmpdir(), "question-kit-consumed-test-"));
    const pkg = join(root, "packages/wj-core");
    const git = (args) =>
        execFileSync("git", args, {
            cwd: root,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        });
    const runGit = async (args) => {
        try {
            return { code: 0, stdout: git(args) };
        } catch (error) {
            return { code: error.status ?? 1, stdout: "" };
        }
    };
    const packagePath = (ref, path) => `${ref}:packages/wj-core/${path}`;
    const find = (changedPaths) =>
        findConsumedPrereleaseChangesets({
            root: pkg,
            base: "HEAD",
            changedPaths,
            runGit,
            objectPath: packagePath,
        });
    try {
        await mkdir(join(pkg, ".changeset/pre"), { recursive: true });
        await writeFile(
            join(pkg, "package.json"),
            '{"name":"@liyun-fe/wj-core","version":"0.0.1-alpha.0"}\n',
        );
        await writeFile(
            join(pkg, "CHANGELOG.md"),
            "# Changelog\n\n## 0.0.1-alpha.0\n",
        );
        await writeFile(
            join(pkg, ".changeset/pre.json"),
            '{"mode":"pre","tag":"alpha"}\n',
        );
        await writeFile(
            join(pkg, ".changeset/pre/old.md"),
            '---\n"@liyun-fe/wj-core": patch\n---\n\nOld release.\n',
        );
        git(["init", "--initial-branch=main"]);
        git(["add", "."]);
        git([
            "-c",
            "user.name=Test",
            "-c",
            "user.email=test@example.invalid",
            "commit",
            "-qm",
            "baseline",
        ]);

        await writeFile(
            join(pkg, "package.json"),
            '{"name":"@liyun-fe/wj-core","version":"0.0.1-alpha.1"}\n',
        );
        await writeFile(
            join(pkg, "CHANGELOG.md"),
            "# Changelog\n\n## 0.0.1-alpha.1\n",
        );
        await writeFile(
            join(pkg, ".changeset/pre/followup.md"),
            '---\n"@liyun-fe/wj-core": minor\n---\n\nNew additive API.\n',
        );
        assert.deepEqual(await find([".changeset/pre/followup.md"]), [
            ".changeset/pre/followup.md",
        ]);

        assert.deepEqual(await find([".changeset/pre/old.md"]), []);
        await writeFile(
            join(pkg, ".changeset/pre/old.md"),
            "Edited archive.\n",
        );
        assert.deepEqual(await find([".changeset/pre/old.md"]), []);
        assert.deepEqual(await find([".changeset/pre/deleted.md"]), []);
        await writeFile(
            join(pkg, "package.json"),
            '{"name":"@liyun-fe/wj-core","version":"0.0.1"}\n',
        );
        await writeFile(
            join(pkg, "CHANGELOG.md"),
            "# Changelog\n\n## 0.0.1\n",
        );
        await rm(join(pkg, ".changeset/pre.json"));
        assert.deepEqual(await find([".changeset/pre/followup.md"]), []);
        await rm(root, { recursive: true, force: true });
    } finally {
        await rm(root, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        });
    }
});
