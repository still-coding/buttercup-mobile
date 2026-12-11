// Core's web bundle expects a browser-style global
globalThis.self = globalThis;

// Native modules have no implementation under Jest: use the libraries' own mocks
jest.mock("@react-native-async-storage/async-storage", () =>
    require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
require("react-native-gesture-handler/jestSetup");
jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));
jest.mock("react-native-encrypted-storage", () => {
    const store = new Map();
    return {
        setItem: jest.fn(async (k, v) => void store.set(k, v)),
        getItem: jest.fn(async k => (store.has(k) ? store.get(k) : null)),
        removeItem: jest.fn(async k => void store.delete(k)),
        clear: jest.fn(async () => store.clear())
    };
});
jest.mock("@dr.pogodin/react-native-fs", () => ({
    DocumentDirectoryPath: "/documents",
    readFile: jest.fn(async () => ""),
    writeFile: jest.fn(async () => undefined),
    exists: jest.fn(async () => false),
    readDir: jest.fn(async () => []),
    mkdir: jest.fn(async () => undefined),
    unlink: jest.fn(async () => undefined)
}));
jest.mock(
    "react-native-safe-area-context",
    () => require("react-native-safe-area-context/jest/mock").default
);
jest.mock("@react-native-clipboard/clipboard", () =>
    require("@react-native-clipboard/clipboard/jest/clipboard-mock")
);
