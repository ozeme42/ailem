const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Prevent EMFILE (too many open files) error on Windows by limiting parallel worker threads
config.maxWorkers = 2;

module.exports = withNativeWind(config, { input: "./app/global.css" });
