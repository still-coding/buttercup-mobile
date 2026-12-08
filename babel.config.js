module.exports = {
    presets: ["module:metro-react-native-babel-preset"],
    plugins: [
        // core 7.11's web bundle (webdav 5.12) uses class private methods
        ["@babel/plugin-transform-class-properties", { loose: true }],
        ["@babel/plugin-transform-private-methods", { loose: true }],
        ["@babel/plugin-transform-private-property-in-object", { loose: true }],
        [
            "module-resolver",
            {
                alias: {
                    // buttercup: "buttercup/web"
                    webdav: "webdav/dist/react-native"
                },
                extensions: [".tsx", ".ts", ".js", ".jsx", ".json"]
            }
        ],
        "react-native-reanimated/plugin" // keep last
    ]
};
