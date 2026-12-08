module.exports = {
    presets: ["module:metro-react-native-babel-preset"],
    plugins: [
        // Buttercup core 7.11's web bundle uses class private methods
        ["@babel/plugin-transform-class-properties", { loose: true }],
        ["@babel/plugin-transform-private-methods", { loose: true }],
        ["@babel/plugin-transform-private-property-in-object", { loose: true }],
        "react-native-reanimated/plugin" // keep last
    ]
};
