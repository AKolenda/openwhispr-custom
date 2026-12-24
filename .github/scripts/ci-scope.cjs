const { execFileSync } = require("node:child_process");
const { appendFileSync, readFileSync } = require("node:fs");

const sharedPaths = new Set([
  ".github/workflows/ci-changes.yml",
  ".github/workflows/codeql.yml",
  ".github/dependabot.yml",
  ".gitattributes",
]);

const registryWorkflows = /^\.github\/workflows\/model-registry[^/]*\.yml$/;

// What can break the Windows and macOS packages but not the Linux one: dependencies, packaging
// configuration, native sources, and what the test steps in those two jobs cover. Every push to
// main builds all platforms whatever it changed.
const platformPaths = [
  /^(package(-lock)?\.json|\.npmrc|\.nvmrc|electron-builder[^/]*\.json)$/,
  /^(patches|resources|scripts|native|model-registry|src\/models)\//,
  /^\.github\/workflows\/build-and-notarize\.yml$/,
  /^src\/helpers\/(parakeet|safeTempDir|windows|macos|[^/]*CppRelease)[^/]*$/,
  /^test\/(scripts\/afterSign|helpers\/(parakeetWsStartup|macosPasteLayout|harness\/peFixture))/,
];
// Files of the Linux and custom Windows builds, which those packages do not contain.
const notPlatformPaths =
  /^(electron-builder\.(custom-linux|routing-win)\.json|scripts\/(build-custom-windows\.ps1|build-linux-.*|verify-linux-.*)|resources\/linux.*|.*\.md)$/;

// The mobile Swift tests compile only these; a JavaScript or dependency change cannot affect them.
const mobileNativePaths =
  /^(openwhispr-mobile\/(modules|plugins)\/|openwhispr-mobile\/scripts\/test-keyboard-|\.github\/workflows\/mobile-ci\.yml$)/;

/**
 * @param {string[]} paths
 * @returns {{desktop: boolean, mobile: boolean, build: boolean, registry: boolean, platforms: boolean, mobile_native: boolean}}
 */
function classifyPaths(paths) {
  let desktop = false;
  let mobile = false;
  let build = false;
  let registry = false;
  let platforms = false;
  let mobileNative = false;
  for (const path of paths) {
    if (sharedPaths.has(path) || path.startsWith(".github/scripts/")) {
      desktop = true;
      mobile = true;
      build = true;
      registry = true;
      platforms = true;
      mobileNative = true;
    } else if (registryWorkflows.test(path)) {
      registry = true;
    } else if (
      path.startsWith("openwhispr-mobile/") ||
      path === ".github/workflows/mobile-ci.yml"
    ) {
      mobile = true;
      if (mobileNativePaths.test(path)) mobileNative = true;
    } else {
      // The app bundles a copy of the registry, so a registry change runs the app's checks too.
      if (path.startsWith("model-registry/")) registry = true;
      desktop = true;
      if (
        !path.endsWith(".md") &&
        path !== "LICENSE" &&
        !path.startsWith(".github/ISSUE_TEMPLATE/")
      ) {
        build = true;
      }
      if (platformPaths.some((pattern) => pattern.test(path)) && !notPlatformPaths.test(path)) {
        platforms = true;
      }
    }
  }
  return { desktop, mobile, build, registry, platforms, mobile_native: mobileNative };
}

/** @param {string} eventName @param {{before?: string}} event @returns {string | null} */
function diffBase(eventName, event) {
  // On pull_request, HEAD is GitHub's test merge; its first parent is the base.
  if (eventName === "pull_request") return "HEAD^1";
  if (
    eventName === "push" &&
    /^[a-f0-9]{40}$/.test(event.before || "") &&
    !/^0+$/.test(event.before)
  ) {
    return event.before;
  }
  return null;
}

/** @returns {void} */
function main() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const base = diffBase(process.env.GITHUB_EVENT_NAME, event);
  let scope = {
    desktop: true,
    mobile: true,
    build: true,
    registry: true,
    platforms: true,
    mobile_native: true,
  };
  if (base) {
    try {
      // Disabling rename detection includes both sides of moves between apps.
      const paths = execFileSync(
        "git",
        ["diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--"],
        {
          encoding: "utf8",
          maxBuffer: 32 * 1024 * 1024,
        }
      );
      scope = classifyPaths(paths.split("\0").filter(Boolean));
    } catch {
      // A missing force-push base must not silently skip validation.
      console.warn("Unable to determine changed paths; running every check.");
    }
  }
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    Object.entries(scope)
      .map(([key, value]) => `${key}=${value}\n`)
      .join("")
  );
}

module.exports = { classifyPaths, diffBase };
if (require.main === module) main();
