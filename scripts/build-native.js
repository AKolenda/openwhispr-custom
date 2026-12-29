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
  win32: [
    "build-windows-key-listener.js",
    "build-windows-fast-paste.js",
    "build-text-monitor.js",
  ],
};

for (const helper of helpers[process.platform] ?? []) {
  const { error, status, signal } = spawnSync(process.execPath, [path.join(__dirname, helper)], {
    stdio: "inherit",
  });
  if (error) throw error;
  if (status !== 0) {
    console.error(`${helper} failed with ${signal || `exit code ${status}`}`);
    process.exit(status ?? 1);
  }
}
