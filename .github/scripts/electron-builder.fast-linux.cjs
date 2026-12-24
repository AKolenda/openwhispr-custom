// The Linux packages of a CI build: every target and check of electron-builder.json, without
// the xz compression that takes most of the build. release.yml compresses in full.
const config = require("../../electron-builder.json");

module.exports = {
  ...config,
  deb: { ...config.deb, compression: "gz" },
  rpm: {
    ...config.rpm,
    fpm: [...config.rpm.fpm, "--rpm-compression", "gzip", "--rpm-compression-level", "1"],
  },
};
