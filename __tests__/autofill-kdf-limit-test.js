// Second re-check 2026-12-09: a vault above the device KDF limit that the
// user accepted on unlock must also open in the autofill screen, but only with
// the parameters this app recorded when sealing. The device limit is lowered
// here, below the test parameters, instead of running a huge Argon2id.
// The web bundles the app runs expect a browser global
global.self = global;
const { Vault, EntryType } = require("buttercup");
const { v3 } = require("iocane/web");
const base64 = require("base64-js");

const mockNativeStore = {};
const mockSecureStore = {};
let mockVaultKey = null;

jest.mock("iocane/web", () => {
    const actual = jest.requireActual("iocane/web");
    return {
        ...actual,
        v3: { ...actual.v3, DEVICE_KDF_LIMITS: { mobile: { m: 19456, t: 2, p: 1 } } }
    };
});
jest.mock("buttercup", () => ({
    ...jest.requireActual("buttercup"),
    getFormatCPasswordKey: () => mockVaultKey
}));
jest.mock("../source/services/autofillBridge", () => ({
    AutoFillBridge: {
        DEVICE_SUPPORTS_AUTOFILL: true,
        getAutoFillEnabledSources: async () => Object.keys(mockNativeStore),
        getEntriesForSourceID: async id => mockNativeStore[id],
        updateEntriesForSourceID: async (id, value) => {
            mockNativeStore[id] = value;
        },
        removeEntriesForSourceID: async id => {
            delete mockNativeStore[id];
        }
    }
}));
jest.mock("../source/services/storage", () => ({
    getSecureStorage: () => ({
        getItem: async key => mockSecureStore[key],
        setItem: async (key, value) => {
            mockSecureStore[key] = value;
        }
    })
}));
jest.mock("../source/services/config", () => ({ getVaultConfig: () => ({ autofill: true }) }));
jest.mock("../source/services/formatC", () => ({ installNativeArgon2: async () => {} }));
jest.mock("../source/library/notifications", () => ({ notifyError: jest.fn() }));

const mockSource = {
    id: "src1",
    name: "Test",
    type: "file",
    _credentials: { id: "creds1" },
    vault: null
};
jest.mock("../source/services/buttercup", () => ({ getVaultSource: () => mockSource }));

const {
    getCredentialsForVault,
    setSourcePassword,
    storeAutofillCredentials
} = require("../source/services/intermediateCredentials");

const TEST_KDF = { m: 32768, t: 2, p: 1 };

beforeAll(async () => {
    require("buttercup").init();
    const vault = Vault.createWithDefaults();
    const entry = vault.findGroupsByTitle("General")[0].createEntry("Bank");
    entry.setProperty("username", "me");
    entry.setProperty("password", "s3cret");
    mockSource.vault = vault;
    mockVaultKey = await v3.newPasswordKey("vault pw", TEST_KDF);
    setSourcePassword("src1", "vault pw");
    await storeAutofillCredentials("src1");
}, 60000);

test("records the sealing KDF and accepts exactly it above the device limit", async () => {
    expect(mockSecureStore["@@autofillSources"][0].kdf).toEqual(TEST_KDF);
    const entries = await getCredentialsForVault("src1", "vault pw");
    expect(entries.map(e => e.password)).toEqual(["s3cret"]);
}, 60000);

test("refuses a container above the limit whose KDF was not recorded", async () => {
    mockSecureStore["@@autofillSources"][0].kdf = { m: 32768, t: 3, p: 1 };
    const err = await getCredentialsForVault("src1", "vault pw").catch(e => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe("KDF_LIMIT_EXCEEDED");
    delete mockSecureStore["@@autofillSources"][0].kdf;
    const err2 = await getCredentialsForVault("src1", "vault pw").catch(e => e);
    expect(err2.code).toBe("KDF_LIMIT_EXCEEDED");
}, 60000);
