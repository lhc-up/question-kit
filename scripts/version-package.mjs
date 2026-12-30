import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
    cp,
    mkdir,
    mkdtemp,
    readFile,
    readdir,
    rm,
    writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

async function files(directory, prefix = "") {
    const result = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(prefix, entry.name);
        if (entry.isDirectory())
            result.push(...(await files(join(directory, entry.name), path)));
        else if (entry.isFile()) result.push(path);
        else throw new Error("Changeset metadata must contain ordinary files");
    }
    return result;
}

// Each package has its own Changesets state; the repository has no workspaces.
// Run the real CLI in a disposable standalone package and apply its outputs only
// after version policy validation. This also works from detached checkouts.
export async function versionPackage(packageRoot, { cli, planRelease } = {}) {
    const root = resolve(packageRoot);
    const manifest = JSON.parse(
        await readFile(join(root, "package.json"), "utf8"),
    );
    const initial = manifest.version === "0.0.0";
    const prerelease = /-(?:alpha|rc)\.\d+$/u.test(manifest.version);
    const temporary = await mkdtemp(join(tmpdir(), "question-kit-version-"));
    const changesetCli =
        cli ?? join(root, "node_modules/@changesets/cli/bin.js");
    assert.equal(typeof planRelease, "function");
    const run = (command, args) =>
        execFileSync(command, args, {
            cwd: temporary,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
        });
    try {
        for (const path of ["package.json", "CHANGELOG.md", ".changeset"]) {
            await cp(join(root, path), join(temporary, path), {
                recursive: true,
            });
        }
        const preservedChangesets = new Map();
        if (initial || prerelease) {
            for (const entry of await readdir(join(temporary, ".changeset"))) {
                if (!entry.endsWith(".md") || entry === "README.md") continue;
                const path = join(temporary, ".changeset", entry);
                const content = await readFile(path, "utf8");
                if (prerelease) preservedChangesets.set(entry, content);
                // Keep Changesets on the approved alpha core version. For an
                // existing prerelease, restore original levels after version
                // calculation so API compatibility checks retain their grade.
                const end = content.indexOf("\n---", 4);
                assert.ok(content.startsWith("---\n") && end > 0);
                await writeFile(
                    path,
                    content
                        .slice(0, end)
                        .replace(/: (?:minor|major)(?=\s*$)/gmu, ": patch") +
                        content.slice(end),
                );
            }
        }
        run("git", ["init", "--quiet", "--initial-branch=main"]);
        run("git", ["add", "."]);
        run("git", [
            "-c",
            "user.name=Release Preparation",
            "-c",
            "user.email=release@example.invalid",
            "-c",
            "commit.gpgsign=false",
            "commit",
            "--quiet",
            "-m",
            "chore: snapshot release inputs",
        ]);
        if (initial)
            run(process.execPath, [changesetCli, "pre", "enter", "alpha"]);
        run(process.execPath, [changesetCli, "version"]);
        for (const [entry, content] of preservedChangesets) {
            await writeFile(
                join(temporary, ".changeset", "pre", entry),
                content,
            );
        }
        const next = JSON.parse(
            await readFile(join(temporary, "package.json"), "utf8"),
        );
        const plan = planRelease({
            packageName: manifest.name,
            currentVersion: manifest.version,
            targetVersion: next.version,
        });
        const oldFiles = await files(join(root, ".changeset"));
        const newFiles = await files(join(temporary, ".changeset"));
        await cp(join(temporary, ".changeset"), join(root, ".changeset"), {
            recursive: true,
        });
        for (const path of oldFiles) {
            if (!newFiles.includes(path))
                await rm(join(root, ".changeset", path));
        }
        for (const path of ["package.json", "CHANGELOG.md"])
            await cp(join(temporary, path), join(root, path));
        const lockPath = join(root, "package-lock.json");
        const lock = JSON.parse(await readFile(lockPath, "utf8"));
        lock.version = next.version;
        lock.packages[""].version = next.version;
        lock.packages[""].license = next.license;
        await writeFile(lockPath, `${JSON.stringify(lock, null, 4)}\n`);
        return plan;
    } finally {
        await rm(temporary, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        });
    }
}

if (
    process.argv[1] &&
    pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const config = JSON.parse(
        await readFile(join(root, "config/repository.json"), "utf8"),
    );
    const selected = config.packages.find(
        (entry) => entry.directory === `packages/${process.argv[2]}`,
    );
    assert.ok(selected, "Select wj-core, editor or wj-ui");
    const directory = join(root, selected.directory);
    const { planRelease } = await import(
        pathToFileURL(join(directory, "config/release-contract.mjs"))
    );
    console.log(
        JSON.stringify(
            await versionPackage(directory, { planRelease }),
            null,
            2,
        ),
    );
}
