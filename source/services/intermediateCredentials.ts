import {
    EntryType,
    EntryURLType,
    VaultSource,
    VaultSourceID,
    getEntryURLs,
    VaultSourceStatus
} from "buttercup";
import { v3 } from "iocane/web";
import * as base64 from "base64-js";
import { installNativeArgon2 } from "./formatC";
import { getVaultSource } from "./buttercup";
import { getVaultConfig } from "./config";
import { AutoFillBridge } from "./autofillBridge";
import {
    IntermediateEntry,
    IntermediateVault,
    StoredAutofillEntries,
    VaultDetails
} from "../types";
import { notifyError } from "../library/notifications";
import { getSecureStorage } from "./storage";

const AUTOFILLABLE_ENTRY_TYPES = [EntryType.Login, EntryType.Website];
const SOURCE_STORAGE_KEY = "@@autofillSources";
/** iocane/3 content type of a vault's sealed autofill entries */
const AUTOFILL_CONTENT_TYPE = "buttercup-autofill";
/** Key in the native per-vault map that holds the sealed entries */
const SEALED_KEY = "sealed";

// Audit 2026-12-08, finding 2: autofill entries are kept as one iocane/3
// container per vault, sealed with an Argon2id key derived from the vault's
// master password. Opening them needs the password (or, later, the
// fingerprint-protected password), never only the device. The key is held
// in memory for the app session, so saving runs no Argon2.
let __sourcePasswords: Record<VaultSourceID, string> = {};
const __sourceKeys: Record<VaultSourceID, any> = {};

async function getSealingKey(sourceID: VaultSourceID): Promise<any> {
    const password = __sourcePasswords[sourceID];
    await installNativeArgon2();
    const held = __sourceKeys[sourceID];
    if (held && held.isValid && held.__password === password) return held;
    if (held && held.isValid) held.destroy();
    const key = await v3.newPasswordKey(password, v3.ARGON2_PROFILES.mobile);
    // Only to notice a password change within this session (memory only)
    Object.defineProperty(key, "__password", { value: password, enumerable: false });
    __sourceKeys[sourceID] = key;
    return key;
}

/**
 * Entries are only usable after the user unlocks: the native store holds
 * nothing readable. Stores from before 2.9.0-pq (readable with the device
 * key alone) are deleted here, once, on app start.
 */
export async function removeLegacyAutofillStores(): Promise<void> {
    if (!AutoFillBridge.DEVICE_SUPPORTS_AUTOFILL) return;
    const sourceIDs: Array<VaultSourceID> = await AutoFillBridge.getAutoFillEnabledSources();
    for (const sourceID of sourceIDs) {
        const stored = await AutoFillBridge.getEntriesForSourceID(sourceID);
        if (typeof stored?.[SEALED_KEY] !== "string") {
            await AutoFillBridge.removeEntriesForSourceID(sourceID);
        }
    }
    const sources = await getStoredIntermediateVaults();
    if (sources.some(source => source.authToken)) {
        await getSecureStorage().setItem(
            SOURCE_STORAGE_KEY,
            sources.map(({ authToken, ...source }) => source)
        );
    }
}

export async function getCredentialsForVault(
    sourceID: VaultSourceID,
    password: string
): Promise<Array<IntermediateEntry>> {
    const vaults = await getStoredIntermediateVaults();
    const vault = vaults.find(v => v.id === sourceID);
    if (!vault) {
        throw new Error(`No autofill vault found: ${sourceID}`);
    }
    const stored = await AutoFillBridge.getEntriesForSourceID(sourceID);
    if (typeof stored?.[SEALED_KEY] !== "string") {
        throw new Error("Open this vault in Buttercup once to set up autofill again");
    }
    await installNativeArgon2();
    // Wrong password: iocane reports WRONG_CREDENTIALS
    const opened = await v3.openContainer(
        base64.toByteArray(stored[SEALED_KEY]),
        { type: "password", password },
        { maxKdf: v3.DEVICE_KDF_LIMITS.mobile, expectedContentType: AUTOFILL_CONTENT_TYPE }
    );
    const entries: StoredAutofillEntries = JSON.parse(new TextDecoder().decode(opened.plaintext));
    return Object.values(entries);
}

async function getStoredIntermediateVaults(): Promise<Array<IntermediateVault>> {
    const sources = (await getSecureStorage().getItem(
        SOURCE_STORAGE_KEY
    )) as Array<IntermediateVault>;
    return Array.isArray(sources) ? sources : [];
}

export async function getStoredVaults(): Promise<Array<VaultDetails>> {
    const sources = await getStoredIntermediateVaults();
    return (sources || []).map((vault, index) => intermediateVaultToDetails(vault, index));
}

function intermediateVaultToDetails(vault: IntermediateVault, index: number): VaultDetails {
    return {
        id: vault.id,
        name: vault.name,
        state: VaultSourceStatus.Locked,
        order: index,
        type: vault.type
    };
}

export async function removeCredentialsForVault(sourceID: VaultSourceID): Promise<void> {
    if (!AutoFillBridge.DEVICE_SUPPORTS_AUTOFILL) {
        return;
    }
    await AutoFillBridge.removeEntriesForSourceID(sourceID);
}

export function setSourcePassword(sourceID: VaultSourceID, password: string) {
    __sourcePasswords[sourceID] = password;
}

export async function storeAutofillCredentials(
    sourceID: VaultSourceID,
    override: boolean = false
): Promise<void> {
    const vaultConfig = getVaultConfig(sourceID);
    if (vaultConfig.autofill || override) {
        const source = getVaultSource(sourceID);
        await storeCredentialsForVault(source);
    }
}

async function storeCredentialsForVault(source: VaultSource): Promise<void> {
    if (!AutoFillBridge.DEVICE_SUPPORTS_AUTOFILL) {
        // No need to do any of this stuff if the user's device doesn't support Autofill (e.g. old version of Android).
        return;
    }
    if (!__sourcePasswords[source.id]) {
        notifyError("Autofill store failure", "Not initialised correctly for this vault");
        return;
    }

    const { vault } = source;
    // Get all entries that are either Logins or Websites
    const entries = vault
        .getAllEntries()
        .filter(entry => AUTOFILLABLE_ENTRY_TYPES.includes(entry.getType()));
    // Update autofill entries
    const autofillEntries: StoredAutofillEntries = entries.reduce((output, entry) => {
        const urls = getEntryURLs(entry.getProperties(), EntryURLType.General);
        return {
            ...output,
            [entry.id]: {
                id: entry.id,
                entryPath: source.name,
                title: (entry.getProperty("title") as string) || "(Untitled entry)",
                username: (entry.getProperty("username") as string) || "",
                password: (entry.getProperty("password") as string) || "",
                urls
            }
        };
    }, {});
    // Seal, then write to native: nothing readable leaves this function
    const key = await getSealingKey(source.id);
    const { data } = await v3.createContainer(
        new TextEncoder().encode(JSON.stringify(autofillEntries)),
        { password: { key }, contentType: AUTOFILL_CONTENT_TYPE }
    );
    await AutoFillBridge.updateEntriesForSourceID(source.id, {
        [SEALED_KEY]: base64.fromByteArray(data)
    });
    // Store vault
    const sources = await getStoredIntermediateVaults();
    const existingSourceInd = sources.findIndex(src => src.id === source.id);
    if (existingSourceInd >= 0) {
        // Replace existing source if it exists
        sources.splice(existingSourceInd, 1);
    }
    sources.unshift({
        id: source.id,
        name: source.name,
        type: source.type
    });
    await getSecureStorage().setItem(SOURCE_STORAGE_KEY, sources);
}
