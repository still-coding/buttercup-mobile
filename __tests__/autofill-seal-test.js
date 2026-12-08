// Re-check 2026-12-08, R1 and R6: autofill entries are sealed and can be
// sealed again (PasswordKey objects are frozen), a format C vault's entries
// use the vault's own key, and locking drops the password.
// The web bundles the app runs expect a browser global
global.self = global;
const { Vault, EntryType } = require("buttercup");
const { v3 } = require("iocane/web");
const base64 = require("base64-js");

const mockNativeStore = {};
const mockSecureStore = {};
let mockVaultKey = null;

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
    getSealingKey,
    setSourcePassword,
    storeAutofillCredentials
} = require("../source/services/intermediateCredentials");
const { notifyError } = require("../source/library/notifications");

// Lowest Argon2id settings iocane accepts, to keep the test quick
const TEST_KDF = { m: 19456, t: 2, p: 1 };

beforeAll(() => {
    require("buttercup").init();
    const vault = Vault.createWithDefaults();
    const entry = vault.findGroupsByTitle("General")[0].createEntry("Bank");
    entry.setProperty("username", "me");
    entry.setProperty("password", "s3cret");
    entry.setProperty("url", "https://bank.example");
    mockSource.vault = vault;
    expect(entry.getType()).toBe(EntryType.Login);
});

test("seals twice in a row and opens with the password (R1)", async () => {
    mockVaultKey = await v3.newPasswordKey("vault pw", TEST_KDF);
    setSourcePassword("src1", "vault pw");
    await storeAutofillCredentials("src1");
    const first = mockNativeStore.src1.sealed;
    await storeAutofillCredentials("src1");
    expect(notifyError).not.toHaveBeenCalled();
    expect(mockNativeStore.src1.sealed).not.toBe(first);
    const entries = await getCredentialsForVault("src1", "vault pw");
    expect(entries.map(e => [e.username, e.password])).toEqual([["me", "s3cret"]]);
    const err = await getCredentialsForVault("src1", "wrong").catch(e => e);
    expect(err).toBeInstanceOf(Error);
}, 60000);

test("a format C vault's entries use the vault's own key and KDF (R6)", async () => {
    mockVaultKey = await v3.newPasswordKey("vault pw", TEST_KDF);
    setSourcePassword("src1", "vault pw");
    expect(await getSealingKey(mockSource)).toBe(mockVaultKey);
    await storeAutofillCredentials("src1");
    const info = v3.inspectContainer(base64.toByteArray(mockNativeStore.src1.sealed));
    expect(
        v3.passwordKeyMatches(mockVaultKey, base64.toByteArray(mockNativeStore.src1.sealed))
    ).toBe(true);
    expect(info.kdf).toEqual(TEST_KDF);
}, 60000);

test("other vaults get an own key, kept until the vault locks", async () => {
    mockVaultKey = null;
    setSourcePassword("src1", "vault pw");
    const own = await getSealingKey(mockSource);
    expect(await getSealingKey(mockSource)).toBe(own);
    setSourcePassword("src1", null);
    expect(own.isValid).toBe(false);
    await expect(getSealingKey(mockSource)).rejects.toThrow("password not available");
    // a store without the password reports and writes nothing
    const before = mockNativeStore.src1.sealed;
    await storeAutofillCredentials("src1");
    expect(mockNativeStore.src1.sealed).toBe(before);
}, 120000);
