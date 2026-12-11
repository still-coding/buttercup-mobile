import { NativeModules } from "react-native";
import EncryptedStorage from "react-native-encrypted-storage";
import { SecureStorageInterface } from "../source/library/interface/SecureStorageInterface";

// Security review 2026-12-11: secrets move from react-native-encrypted-storage
// to the native BCSecureStore without loss.

const store = new Map<string, string>();
NativeModules.BCSecureStore = {
    getItem: jest.fn(async (k: string) => (store.has(k) ? store.get(k) : null)),
    setItem: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    removeItem: jest.fn(async (k: string) => void store.delete(k)),
    clear: jest.fn(async () => store.clear())
};

jest.mock("../source/library/notifications", () => ({ notifyError: jest.fn() }));

describe("SecureStorageInterface", () => {
    const storage = new SecureStorageInterface();

    beforeEach(async () => {
        store.clear();
        await EncryptedStorage.clear();
    });

    it("stores and reads in the new store only", async () => {
        await storage.setItem("@@k", { a: 1 });
        expect(JSON.parse(store.get("@@k"))).toEqual({ a: 1 });
        expect(await EncryptedStorage.getItem("@@k")).toBeNull();
        expect(await storage.getItem("@@k")).toEqual({ a: 1 });
    });

    it("moves a value from the old store on first read", async () => {
        await EncryptedStorage.setItem("@@biometricunlock", JSON.stringify({ v1: "sealed" }));
        expect(await storage.getItem("@@biometricunlock")).toEqual({ v1: "sealed" });
        expect(JSON.parse(store.get("@@biometricunlock"))).toEqual({ v1: "sealed" });
        expect(await EncryptedStorage.getItem("@@biometricunlock")).toBeNull();
    });

    it("keeps the old value when the copy can't be read back", async () => {
        await EncryptedStorage.setItem("@@k", JSON.stringify([1]));
        (NativeModules.BCSecureStore.setItem as jest.Mock).mockImplementationOnce(async () => {});
        expect(await storage.getItem("@@k")).toEqual([1]);
        expect(await EncryptedStorage.getItem("@@k")).toBe(JSON.stringify([1]));
    });

    it("returns null when neither store has the value", async () => {
        expect(await storage.getItem("@@missing")).toBeNull();
    });

    it("a write replaces a stale old copy", async () => {
        await EncryptedStorage.setItem("@@k", JSON.stringify("old"));
        await storage.setItem("@@k", "new");
        expect(await EncryptedStorage.getItem("@@k")).toBeNull();
        expect(await storage.getItem("@@k")).toBe("new");
    });

    it("remove and clear empty both stores", async () => {
        await storage.setItem("@@a", 1);
        await EncryptedStorage.setItem("@@b", "2");
        await storage.removeItem("@@a");
        expect(store.has("@@a")).toBe(false);
        await storage.clearStorage();
        expect(await EncryptedStorage.getItem("@@b")).toBeNull();
    });
});
