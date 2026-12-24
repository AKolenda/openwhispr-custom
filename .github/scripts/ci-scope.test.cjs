const test = require("node:test");
const assert = require("node:assert/strict");
const { classifyPaths: classifyAll, diffBase } = require("./ci-scope.cjs");

/** The scopes that pick applications; what picks platforms and native tests has its own tests. */
function classifyPaths(paths) {
  const { platforms: _platforms, mobile_native: _mobileNative, ...scope } = classifyAll(paths);
  return scope;
}

test("desktop source and dependency changes only select desktop", () => {
  assert.deepEqual(classifyPaths(["src/main.ts", "package-lock.json", ".nvmrc"]), {
    desktop: true,
    mobile: false,
    build: true,
    registry: false,
  });
});

test("mobile source, dependencies, docs and workflow only select mobile", () => {
  for (const path of [
    "openwhispr-mobile/app/index.tsx",
    "openwhispr-mobile/package-lock.json",
    "openwhispr-mobile/README.md",
    ".github/workflows/mobile-ci.yml",
  ]) {
    assert.deepEqual(classifyPaths([path]), {
      desktop: false,
      mobile: true,
      build: false,
      registry: false,
    });
  }
});

test("mixed changes and cross-app renames select both", () => {
  assert.deepEqual(classifyPaths(["src/old.ts", "openwhispr-mobile/src/new.ts"]), {
    desktop: true,
    mobile: true,
    build: true,
    registry: false,
  });
});

test("shared CI configuration selects both", () => {
  for (const path of [
    ".github/workflows/ci-changes.yml",
    ".github/workflows/codeql.yml",
    ".github/scripts/ci-scope.cjs",
    ".github/dependabot.yml",
    ".gitattributes",
  ]) {
    assert.deepEqual(classifyPaths([path]), {
      desktop: true,
      mobile: true,
      build: true,
      registry: true,
    });
  }
});

test("desktop docs do not require packaging", () => {
  assert.deepEqual(
    classifyPaths(["README.md", "docs/setup.md", "LICENSE", ".github/ISSUE_TEMPLATE/bug.yml"]),
    {
      desktop: true,
      mobile: false,
      build: false,
      registry: false,
    }
  );
});

test("desktop workflows do not select mobile", () => {
  assert.deepEqual(
    classifyPaths([
      ".github/workflows/build-and-notarize.yml",
      ".github/workflows/lockfile-lint.yml",
    ]),
    {
      desktop: true,
      mobile: false,
      build: true,
      registry: false,
    }
  );
});

test("registry changes select the registry and the desktop checks that bundle it", () => {
  assert.deepEqual(classifyPaths(["model-registry/registry/whisper.json"]), {
    desktop: true,
    mobile: false,
    build: true,
    registry: true,
  });
  assert.deepEqual(classifyPaths(["model-registry/README.md"]), {
    desktop: true,
    mobile: false,
    build: false,
    registry: true,
  });
});

test("registry workflows select only the registry", () => {
  for (const path of [
    ".github/workflows/model-registry.yml",
    ".github/workflows/model-registry-publish.yml",
  ]) {
    assert.deepEqual(classifyPaths([path]), {
      desktop: false,
      mobile: false,
      build: false,
      registry: true,
    });
  }
});

test("Windows and macOS packages are selected by what can break them", () => {
  for (const path of [
    "package-lock.json",
    "electron-builder.json",
    "electron-builder.unsigned-win.json",
    "resources/macos-fast-paste.swift",
    "resources/windows-mic-listener.c",
    "scripts/afterSign.js",
    "patches/ehbp+0.2.5.patch",
    "native/meeting-aec-helper/CMakeLists.txt",
    "model-registry/registry/whisper.json",
    "src/helpers/parakeetWsServer.js",
    "test/helpers/macosPasteLayout.test.js",
    ".github/workflows/build-and-notarize.yml",
    ".github/workflows/ci-changes.yml",
  ]) {
    assert.equal(classifyAll([path]).platforms, true, path);
  }
  for (const path of [
    "src/components/App.tsx",
    "src/helpers/audioManager.js",
    "resources/linux-fast-paste.c",
    "electron-builder.custom-linux.json",
    "electron-builder.routing-win.json",
    "scripts/build-custom-windows.ps1",
    ".github/workflows/build-custom-windows.yml",
    "openwhispr-mobile/package-lock.json",
  ]) {
    assert.equal(classifyAll([path]).platforms, false, path);
  }
});

test("mobile Swift tests are selected by native sources, not by JavaScript or dependencies", () => {
  for (const path of [
    "openwhispr-mobile/plugins/keyboard-extension/ios/KeyboardViewController.swift",
    "openwhispr-mobile/modules/live-activity/tests/run-resolver-tests.sh",
    "openwhispr-mobile/scripts/test-keyboard-typing.sh",
    ".github/workflows/mobile-ci.yml",
    ".github/scripts/ci-scope.cjs",
  ]) {
    assert.equal(classifyAll([path]).mobile_native, true, path);
  }
  for (const path of [
    "openwhispr-mobile/package-lock.json",
    "openwhispr-mobile/app/index.tsx",
    "src/main.ts",
  ]) {
    assert.equal(classifyAll([path]).mobile_native, false, path);
  }
});

test("handles large diffs and unusual file names without truncation", () => {
  const paths = Array.from({ length: 500 }, (_, index) => `openwhispr-mobile/src/file-${index}.ts`);
  paths.push("src/file with\na newline.ts");
  assert.deepEqual(classifyPaths(paths), {
    desktop: true,
    mobile: true,
    build: true,
    registry: false,
  });
});

test("empty diff selects neither app", () => {
  assert.deepEqual(classifyPaths([]), {
    desktop: false,
    mobile: false,
    build: false,
    registry: false,
  });
});

test("PRs compare against the merge parent and pushes cover every pushed commit", () => {
  const before = "a".repeat(40);
  assert.equal(diffBase("pull_request", {}), "HEAD^1");
  assert.equal(diffBase("push", { before }), before);
  assert.equal(diffBase("push", { before: "0".repeat(40) }), null);
  assert.equal(diffBase("push", { before: "--invalid" }), null);
  assert.equal(diffBase("workflow_dispatch", {}), null);
  assert.equal(diffBase("schedule", {}), null);
});
