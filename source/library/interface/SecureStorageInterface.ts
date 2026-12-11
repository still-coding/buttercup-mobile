import { NativeModules } from "react-native";
import EncryptedStorage from "react-native-encrypted-storage";
import { notifyError } from "../notifications";

type StorableValue = string | number | boolean | null | Record<string, unknown> | Array<unknown>;

interface SecureStoreModule {
    getItem: (name: string) => Promise<string | null>;
    setItem: (name: string, value: string) => Promise<void>;
    removeItem: (name: string) => Promise<void>;
    clear: () => Promise<void>;
}

/**
 * App secrets: the native BCSecureStore (Android Keystore AES-256-GCM).
 *
 * Earlier versions kept them in react-native-encrypted-storage (deprecated
 * androidx.security-crypto; security review 2026-12-11). A value found only
 * there is copied over on first read, read back, and only then removed from
 * the old store. The old library stays, read-only, for one release.
 */
/** The old store only gets cleaned up: its failures must not fail a write */
async function legacyCleanup(action: () => Promise<unknown>): Promise<void> {
    try {
        await action();
    } catch (err) {
        // Nothing to do: the value there is no longer read once the new store has it
    }
}

export class SecureStorageInterface {
    private get store(): SecureStoreModule {
        return NativeModules.BCSecureStore as SecureStoreModule;
    }

    async clearStorage(): Promise<void> {
        try {
            await this.store.clear();
            await legacyCleanup(() => EncryptedStorage.clear());
        } catch (err) {
            notifyError("Failed clearing storage", err.message);
        }
    }

    async getItem(key: string): Promise<unknown> {
        try {
            const value = await this.store.getItem(key);
            if (value !== null && value !== undefined) return JSON.parse(value);
            return await this.migrateItem(key);
        } catch (err) {
            notifyError("Failed reading storage", err.message);
            return undefined;
        }
    }

    async removeItem(key: string): Promise<void> {
        try {
            await this.store.removeItem(key);
            await legacyCleanup(() => EncryptedStorage.removeItem(key));
        } catch (err) {
            notifyError("Failed removing storage item", err.message);
        }
    }

    async setItem(key: string, value: StorableValue): Promise<void> {
        try {
            await this.store.setItem(key, JSON.stringify(value));
            // A stale copy in the old store must not come back later
            await legacyCleanup(() => EncryptedStorage.removeItem(key));
        } catch (err) {
            notifyError("Failed writing storage", err.message);
        }
    }

    /** Move one value from the old store; returns it (null if there is none) */
    private async migrateItem(key: string): Promise<unknown> {
        const legacy = await EncryptedStorage.getItem(key);
        if (legacy === null || legacy === undefined) return null;
        const parsed = JSON.parse(legacy);
        await this.store.setItem(key, legacy);
        if ((await this.store.getItem(key)) === legacy) {
            await legacyCleanup(() => EncryptedStorage.removeItem(key));
        }
        return parsed;
    }
}
