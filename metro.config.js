const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import("@react-native/metro-config").MetroConfig}
 */

// const config = {};
const defaultConfig = getDefaultConfig(__dirname);
const {
    resolver: { assetExts }
} = defaultConfig;

module.exports = mergeConfig(defaultConfig, {
    transformer: {
        babelTransformerPath: require.resolve("react-native-svg-transformer"),
        getTransformOptions: async () => ({
            transform: {
                experimentalImportSupport: false,
                inlineRequires: true
            }
        })
    },
    resolver: {
        assetExts: assetExts.filter(ext => ext !== "svg"),
        extraNodeModules: {
            path: require.resolve("path-browserify"),
            stream: require.resolve("stream-browserify")
        },
        sourceExts: ["jsx", "js", "ts", "tsx", "svg", "cjs", "json"],
        // Buttercup core's package "exports" only offers "browser" and "default"
        // (Node) builds; React Native needs the web build (as Jest maps it)
        resolveRequest: (context, moduleName, platform) => {
            if (moduleName === "buttercup") {
                return {
                    type: "sourceFile",
                    filePath: require.resolve("buttercup/web")
                };
            }
            return context.resolveRequest(context, moduleName, platform);
        }
    }
});
