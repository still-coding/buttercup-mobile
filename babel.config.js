module.exports = {
    presets: ["module:@react-native/babel-preset"],
    overrides: [
        {
            // Buttercup core's web bundle uses class private methods. Only for
            // these files: ahead of the TypeScript transform, these plugins
            // would turn declare-only (abstract) fields in libraries shipped as
            // TypeScript source (UI Kitten 6) into real assignments.
            test: /node_modules[\\/](buttercup|iocane)[\\/]/,
            plugins: [
                ["@babel/plugin-transform-class-properties", { loose: true }],
                ["@babel/plugin-transform-private-methods", { loose: true }],
                ["@babel/plugin-transform-private-property-in-object", { loose: true }]
            ]
        }
    ],
    plugins: [
        "react-native-worklets/plugin" // keep last (Reanimated 4)
    ]
};
