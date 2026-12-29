#!/usr/bin/env node

const { spawnSync } = require("node:child_process");
const path = require("node:path");

// Select by host. Individual helpers handle TARGET_ARCH for cross-compilation.
const helpers = {
  darwin: [
    "build-globe-listener.js",
    "build-macos-fast-paste.js",
    "build-text-monitor.js",
    "build-media-remote.js",
    "build-mediaremote-adapter.js",
    "build-macos-mic-listener.js",
    "build-macos-managed-policy.js",
    "build-macos-calendar-listener.js",
    "build-macos-audio-tap.js",
    "build-macos-window-bounds.js",
    "build-macos-parakeet-coreml.js",
  ],
  linux: [
    "build-linux-key-listener.js",
    "build-linux-fast-paste.js",
    "build-linux-system-audio.js",
    "build-text-monitor.js",
  ],
  win32: ["build-windows-key-listener.js", "build-windows-fast-paste.js", "build-text-monitor.js"],
};

for (const helper of helpers[process.platform] ?? []) {
  const args = [path.join(__dirname, helper)];
  if (helper === "build-macos-parakeet-coreml.js") {
    // Only the final npm run received arguments. Flags needed a second -- to reach the helper.
    const extra = process.argv.slice(2);
    const separator = extra.indexOf("--");
    args.push(
      ...extra.filter((arg, i) => !arg.startsWith("-") || (separator >= 0 && i > separator))
    );
  }

  const { error, status, signal } = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (error) throw error;
  if (status !== 0) {
    console.error(`${helper} failed with ${signal || `exit code ${status}`}`);
    process.exit(status ?? 1);
  }
}
