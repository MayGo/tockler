// node merge-mac-manifests.mjs <x64 latest-mac.yml> <arm64 latest-mac.yml> <output>
//
// Each Mac build writes a latest-mac.yml with its own files only, and the later upload replaces the earlier one.
// The updater needs both in one list: an Intel Mac ignores arm64 files and fails when no other zip is listed.
import { readFileSync, writeFileSync } from 'node:fs';

const [x64Path, arm64Path, outputPath] = process.argv.slice(2);

const fail = (message) => {
    console.error(message);
    process.exit(1);
};

const read = (path) => {
    const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
    const version = /^version: (.+)$/m.exec(text)?.[1];
    // The indented lines under "files:".
    const files = /^files:\n((?: +.*\n)+)/m.exec(text)?.[1];
    if (!version || !files || !/url: \S+\.zip$/m.test(files)) {
        fail(`${path} has no version or lists no zip`);
    }
    return { text, version, files };
};

const x64 = read(x64Path);
const arm64 = read(arm64Path);

if (x64.version !== arm64.version) {
    fail(`The versions differ: ${x64.version} and ${arm64.version}`);
}
if (/arm64/.test(x64.files) || !/arm64/.test(arm64.files)) {
    fail('The first manifest must list the Intel files and the second the arm64 files');
}

// The rest of the Intel manifest stays. Its top-level path is the one very old versions of the updater read.
writeFileSync(
    outputPath,
    x64.text.replace(x64.files, () => x64.files + arm64.files),
);
