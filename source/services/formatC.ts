import { Alert } from "react-native";
import * as base64 from "base64-js";
import { v3 } from "iocane/web";
import {
    FormatCHooks,
    FormatCKdfParams,
    FormatCVaultRecord,
    VaultFormatID,
    setFormatCHooks
} from "buttercup";
import { CryptoBridge } from "./cryptoBridge";
import { getAsyncStorage } from "./storage";

// Vault format C (iocane/3): native Argon2id plus the open-time safety checks
// (KDF ceiling, rollback warning) that core asks the app for.

const RECORDS_KEY = "bcup:formatC:records";
const PINS_KEY = "bcup:formatC:pins";

const __warnedRollbacks = new Set<string>();

/**
 * Use the native (BouncyCastle) Argon2id. Hermes has no WebAssembly and the
 * pure-JS default would take minutes at vault parameters. iocane runs its
 * known-answer self-tests first and keeps the default if they fail.
 */
let __argon2Installed: Promise<void> | null = null;

/** Idempotent: also needed by the autofill screen, which runs no app init */
export function installNativeArgon2(): Promise<void> {
    if (!__argon2Installed) __argon2Installed = installNativeArgon2Once();
    return __argon2Installed;
}

async function installNativeArgon2Once(): Promise<void> {
    try {
        await v3.setArgon2idImplementation(async (password, salt, { m, t, p }) => {
            const output = await CryptoBridge.argon2id(
                base64.fromByteArray(password),
                base64.fromByteArray(salt),
                m,
                t,
                p,
                32
            );
            return base64.toByteArray(output);
        });
    } catch (err) {
        console.error("Argon2id: native backend failed its self-test, using the JS fallback", err);
    }
}

async function getRecords(): Promise<Record<string, FormatCVaultRecord>> {
    const raw = await getAsyncStorage().getValue(RECORDS_KEY);
    if (!raw) return {};
    try {
        return JSON.parse(raw);
    } catch (err) {
        return {};
    }
}

function describeKdf(kdf: FormatCKdfParams): string {
    return `${Math.round(kdf.m / 1024)} MiB memory, ${kdf.t} passes, ${kdf.p} lanes`;
}

function confirmKdf({
    kdf,
    reason,
    previous
}: {
    kdf: FormatCKdfParams;
    reason: "device-limit" | "increased";
    previous: FormatCKdfParams | null;
}): Promise<boolean> {
    const message =
        reason === "increased" && previous
            ? `This vault's key derivation settings increased since it was last opened on this device (${describeKdf(
                  previous
              )} → ${describeKdf(kdf)}). Continue only if you changed them yourself.`
            : `This vault asks for key derivation settings above this device's normal limit (${describeKdf(
                  kdf
              )}). Unlocking may take very long or run out of memory. A tampered vault file could do this on purpose. Continue only if you set these values yourself.`;
    return new Promise(resolve => {
        Alert.alert(
            "Unusual vault settings",
            message,
            [
                { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
                { text: "Unlock anyway", style: "destructive", onPress: () => resolve(true) }
            ],
            { cancelable: true, onDismiss: () => resolve(false) }
        );
    });
}

function warnRollback({ fileId, seq, lastSeq }: { fileId: string; seq: number; lastSeq: number }) {
    console.warn(`Format C: vault ${fileId} rolled back (save ${seq}, previously saw ${lastSeq})`);
    const key = `${fileId}:${seq}`;
    if (__warnedRollbacks.has(key)) return;
    __warnedRollbacks.add(key);
    // Warn without blocking the open
    Alert.alert(
        "Older vault version",
        `This vault file is older than one already opened on this device (save ${seq}, previously ${lastSeq}). ` +
            "Someone may have replaced it with an old copy, or a sync may not have finished. " +
            "Recent changes may be missing: check before editing."
    );
}

type Pins = Record<string, { fileId: string; pinnedAt: number }>;

async function getPins(): Promise<Pins> {
    const raw = await getAsyncStorage().getValue(PINS_KEY);
    if (!raw) return {};
    try {
        return JSON.parse(raw);
    } catch (err) {
        return {};
    }
}

async function setPins(pins: Pins): Promise<void> {
    await getAsyncStorage().setValue(PINS_KEY, JSON.stringify(pins));
}

export async function removeFormatCPin(sourceID: string): Promise<void> {
    const pins = await getPins();
    if (!pins[sourceID]) return;
    delete pins[sourceID];
    await setPins(pins);
}

function confirmReplacedFile(): Promise<boolean> {
    return new Promise(resolve => {
        Alert.alert(
            "Vault file replaced",
            "This vault's file is a different Format C file than the one opened here before. It may have been replaced by another copy of the vault, or by someone else's file. Open it only if you replaced it yourself.",
            [
                { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
                { text: "Open anyway", style: "destructive", onPress: () => resolve(true) }
            ],
            { cancelable: true, onDismiss: () => resolve(false) }
        );
    });
}

/**
 * A vault seen in format C stays format C: refuse it if its file now reads as
 * an older format (e.g. the official app saved over it), ask if it became a
 * different format-C file. Runs before the vault counts as unlocked.
 */
async function checkLoadedVault({
    sourceID,
    formatID,
    fileId
}: {
    sourceID: string;
    formatID: VaultFormatID;
    fileId: string | null;
}): Promise<void> {
    const pins = await getPins();
    const pin = pins[sourceID];
    if (formatID !== VaultFormatID.C) {
        if (pin) {
            throw new Error(
                "This vault was upgraded to Format C, but its file now uses an older, weaker format. " +
                    "It may have been saved by an old Buttercup app or restored from an old copy. It was not opened."
            );
        }
        return;
    }
    if (pin && fileId && pin.fileId !== fileId && !(await confirmReplacedFile())) {
        throw new Error(
            "The vault file was replaced by a different Format C file and was not opened."
        );
    }
    if (fileId && (!pin || pin.fileId !== fileId)) {
        pins[sourceID] = { fileId, pinnedAt: pin?.pinnedAt ?? Date.now() };
        await setPins(pins);
    }
}

function buildHooks(): FormatCHooks {
    return {
        kdfProfile: v3.ARGON2_PROFILES.mobile,
        maxKdf: v3.DEVICE_KDF_LIMITS.mobile,
        getVaultRecord: async (fileId: string) => (await getRecords())[fileId] || null,
        setVaultRecord: async (fileId: string, record: FormatCVaultRecord) => {
            const records = await getRecords();
            records[fileId] = record;
            await getAsyncStorage().setValue(RECORDS_KEY, JSON.stringify(records));
        },
        confirmKdf,
        onRollback: warnRollback,
        checkLoadedVault,
        // Each rekey links to the previous key epoch (iocane/3 format v2), so a
        // replayed epoch this device skipped is refused (audit finding 6, R3).
        // Only desktop 2.30+ and mobile 2.8.0-pq+ open a vault after that.
        writeEpochLinks: true
    };
}

export async function initialiseFormatC(): Promise<void> {
    setFormatCHooks(buildHooks());
    await installNativeArgon2();
}
