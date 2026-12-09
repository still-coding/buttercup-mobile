import EventEmitter from "eventemitter3";
import { NativeModules } from "react-native";
import * as base64 from "base64-js";
import { VaultSourceID } from "buttercup";
import { getSecureStorage } from "./storage";

// Audit 2026-12-08, finding 8: a vault's master password is kept encrypted
// with a per-vault Android Keystore key that only a strong biometric check
// can use (BiometricPrompt + CryptoObject, native BCBiometrics). Stored here
// is only that ciphertext. New fingerprints invalidate the key.

interface BiometricsModule {
    isAvailable: () => Promise<boolean>;
    encrypt: (alias: string, plaintextB64: string, title: string) => Promise<string | null>;
    decrypt: (alias: string, sealedB64: string, title: string) => Promise<string | null>;
    deleteKey: (alias: string) => Promise<boolean>;
}

const { BCBiometrics } = NativeModules as { BCBiometrics: BiometricsModule };

/** sourceID -> base64(iv || AES-GCM(password)) */
const BIOMETRIC_UNLOCK_KEY = "@@biometricunlock";
/** Versions before 2.9.0-pq kept the plain passwords here */
const LEGACY_TOUCH_UNLOCK_KEY = "@@touchunlock";

let __ee: EventEmitter = null;

const keyAlias = (sourceID: VaultSourceID) => `pw.buttercup.mobile.biometric.${sourceID}`;

/**
 * Whether fingerprint unlock can be used. The fingerprint itself is checked
 * when the vault key is used, so there is no separate prompt here.
 */
export async function authenticateBiometrics(): Promise<boolean> {
    return biometricsAvailable();
}

export async function biometricsAvailable(): Promise<boolean> {
    try {
        return !!BCBiometrics && (await BCBiometrics.isAvailable());
    } catch (err) {
        return false;
    }
}

export async function biometicsEnabledForSource(sourceID: VaultSourceID): Promise<boolean> {
    const sealed = await getSealedPasswords();
    return sealed.hasOwnProperty(sourceID);
}

export async function disableBiometicsForSource(sourceID: VaultSourceID): Promise<void> {
    const sealed = await getSealedPasswords();
    delete sealed[sourceID];
    await setSealedPasswords(sealed);
    await BCBiometrics.deleteKey(keyAlias(sourceID)).catch(() => {});
    getBiometricEvents().emit(`biometrics-changed:${sourceID}`, { state: "disabled" });
}

export async function enableBiometricsForSource(
    sourceID: VaultSourceID,
    password: string
): Promise<void> {
    const sealedPassword = await BCBiometrics.encrypt(
        keyAlias(sourceID),
        base64.fromByteArray(new TextEncoder().encode(password)),
        "Turn on fingerprint unlock"
    );
    if (!sealedPassword) {
        throw new Error("Fingerprint check cancelled");
    }
    const sealed = await getSealedPasswords();
    await setSealedPasswords({ ...sealed, [sourceID]: sealedPassword });
    getBiometricEvents().emit(`biometrics-changed:${sourceID}`, { state: "enabled" });
}

/**
 * Shows the fingerprint prompt. Resolves null if the user cancels or picks
 * "Use password".
 */
export async function getBiometricCredentialsForSource(sourceID: VaultSourceID): Promise<string> {
    const sealed = await getSealedPasswords();
    if (!sealed[sourceID]) return null;
    let plaintextB64: string | null;
    try {
        plaintextB64 = await BCBiometrics.decrypt(
            keyAlias(sourceID),
            sealed[sourceID],
            "Unlock vault"
        );
    } catch (err) {
        if (err?.code === "KEY_INVALIDATED" || err?.code === "KEY_MISSING") {
            await disableBiometicsForSource(sourceID);
            throw new Error(
                "Fingerprint unlock was turned off for this vault because the fingerprints on this phone changed. Unlock with your password, then turn it on again."
            );
        }
        throw err;
    }
    if (!plaintextB64) return null;
    return new TextDecoder().decode(base64.toByteArray(plaintextB64));
}

export function getBiometricEvents(): EventEmitter {
    if (!__ee) {
        __ee = new EventEmitter();
    }
    return __ee;
}

/** Delete the plain-password store of earlier versions (once, on start) */
export async function removeLegacyBiometricStore(): Promise<void> {
    const legacy = await getSecureStorage().getItem(LEGACY_TOUCH_UNLOCK_KEY);
    if (legacy !== null && legacy !== undefined) {
        await getSecureStorage().removeItem(LEGACY_TOUCH_UNLOCK_KEY);
    }
}

async function getSealedPasswords(): Promise<Record<VaultSourceID, string>> {
    const stored = (await getSecureStorage().getItem(BIOMETRIC_UNLOCK_KEY)) as Record<
        VaultSourceID,
        string
    >;
    return typeof stored === "object" && stored !== null ? { ...stored } : {};
}

async function setSealedPasswords(sealed: Record<VaultSourceID, string>): Promise<void> {
    await getSecureStorage().setItem(BIOMETRIC_UNLOCK_KEY, sealed);
}
